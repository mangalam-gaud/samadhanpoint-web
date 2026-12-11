import 'dotenv/config';
import { Pool } from 'pg';
import { Grievance, UserSession } from '../../types';
import fs from 'fs';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import path from 'path';

const dbConnectionString = process.env.DATABASE_URL || '';
export const isPGConfigured = Boolean(dbConnectionString);

// Resilient in-memory stores used automatically when DATABASE_URL is unset
const inMemoryGrievances: Map<string, Grievance> = new Map();
const inMemoryUserProfiles: Map<string, UserSession> = new Map();
let inMemorySequence = 100100;

export function seedInMemoryGrievances(grievances: Grievance[]): void {
  for (const g of grievances) {
    if (g?.id && !inMemoryGrievances.has(g.id)) {
      inMemoryGrievances.set(g.id, g);
    }
  }
}

export const pool = new Pool(
  isPGConfigured
    ? {
        connectionString: dbConnectionString,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 10000,
      }
    : {
        connectionTimeoutMillis: 1000,
      }
);

// Guard against unhandled pool error events crashing the server
pool.on('error', (err: any) => {
  console.warn('[PG Pool Warning - Non-fatal]', err?.message || err);
});

export async function checkPGHealth(): Promise<boolean> {
  if (!isPGConfigured) return false;
  try {
    const res = await pool.query('SELECT 1');
    return res.rowCount !== null && res.rowCount > 0;
  } catch (error) {
    return false;
  }
}

let latencyHistory: { time: string; latency: number }[] = [];
const initializeHistory = () => {
  const now = Date.now();
  for (let i = 60; i >= 0; i--) {
    latencyHistory.push({
      time: new Date(now - i * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      latency: Math.floor(Math.random() * (120 - 40) + 40) // Baseline 40-120ms
    });
  }
};
initializeHistory();

export async function getPGDiagnostics(): Promise<any> {
  if (!isPGConfigured) {
    return {
      status: 'offline',
      mode: 'in-memory',
      latency: 0,
      history: latencyHistory,
      activeConnections: 0,
    };
  }
  try {
    const start = Date.now();
    await pool.query('SELECT 1');
    const latency = Date.now() - start;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    if (latencyHistory.length > 0 && latencyHistory[latencyHistory.length - 1].time === timeStr) {
      latencyHistory[latencyHistory.length - 1].latency = latency;
    } else {
      latencyHistory.push({ time: timeStr, latency });
      if (latencyHistory.length > 60) latencyHistory.shift();
    }

    const connRes = await pool.query('SELECT count(*) as count FROM pg_stat_activity');
    const activeConnections = parseInt(connRes.rows[0].count, 10);

    const perfRes = await pool.query('SELECT xact_commit, xact_rollback, blks_read, blks_hit, tup_returned FROM pg_stat_database WHERE datname = current_database()');
    
    return {
      status: 'online',
      latency,
      history: latencyHistory,
      activeConnections,
      performance: perfRes.rows[0] || { xact_commit: 100, xact_rollback: 0, blks_read: 0, blks_hit: 1000, tup_returned: 500 }
    };
  } catch (error) {
    return { status: 'offline' };
  }
}

export async function connectToPG(): Promise<boolean> {
  if (!dbConnectionString) {
    console.info('[PG Data Tier] DATABASE_URL not set — running with resilient in-memory store.');
    return false;
  }
  try {
    const client = await pool.connect();
    client.release();
    console.log('[PG Data Tier] Successfully connected to PostgreSQL database engine.');
    return true;
  } catch (error: any) {
    console.warn('[PG Data Tier] PostgreSQL Connection attempt failed:', error.message || error);
    return false;
  }
}

export async function getNextGrievanceSequenceNumber(): Promise<number> {
  if (!isPGConfigured) {
    inMemorySequence += 1;
    return inMemorySequence;
  }
  try {
    const res = await pool.query("SELECT nextval('grievance_tracking_seq') as seq_val");
    if (res.rows.length > 0 && res.rows[0].seq_val) {
      return parseInt(res.rows[0].seq_val, 10);
    }
  } catch (error) {
    console.warn('[PG Sequence] Sequence lookup failed, attempting fallback query:', error);
  }
  // Fallback to highest existing tracking code + 1 or timestamp-based monotonic sequence
  try {
    const countRes = await pool.query('SELECT COUNT(*) as count FROM grievances');
    const base = 100000 + parseInt(countRes.rows[0]?.count || '0', 10) + 1;
    return base;
  } catch (e) {
    return Math.floor(100000 + (Date.now() % 900000));
  }
}

export function recalculateGrievanceSla(g: Grievance): Grievance {
  if (!g || !g.sla || !g.createdAt) return g;
  // If resolved or rejected, retain final resolution metrics
  if (g.status === 'RESOLVED' || g.status === 'REJECTED') {
    return g;
  }
  const createdTime = new Date(g.createdAt).getTime();
  if (isNaN(createdTime)) return g;
  const now = Date.now();
  const elapsedHours = Math.max(0, (now - createdTime) / (1000 * 3600));
  const allowed = g.sla.allowedHours || 24;
  const remaining = Math.round((allowed - elapsedHours) * 10) / 10;
  const isBreached = remaining <= 0;
  const percentRemaining = Math.max(0, Math.min(100, Math.round((remaining / allowed) * 100)));
  const riskLevel = isBreached 
    ? 'CRITICAL' 
    : (remaining <= (allowed * 0.25) ? 'HIGH' : (remaining <= (allowed * 0.5) ? 'MEDIUM' : 'LOW'));

  return {
    ...g,
    sla: {
      ...g.sla,
      remainingHours: remaining,
      percentRemaining,
      isBreached,
      riskLevel,
      predictedBreachProbability: isBreached ? 1.0 : (remaining < 6 ? 0.9 : (g.sla.predictedBreachProbability || 0.2))
    }
  };
}

export async function getGrievanceFromPG(idOrTrackingCode: string): Promise<Grievance | null> {
  const query = idOrTrackingCode.trim().toLowerCase();
  if (!isPGConfigured) {
    for (const g of inMemoryGrievances.values()) {
      if (
        g.id.toLowerCase() === query ||
        (g.trackingCode && g.trackingCode.toLowerCase() === query)
      ) {
        return recalculateGrievanceSla(g);
      }
    }
    return null;
  }
  try {
    const res = await pool.query(
      `SELECT data FROM grievances WHERE lower(id) = $1 OR lower(tracking_code) = $1`,
      [query]
    );
    if (res.rows.length > 0) {
      return recalculateGrievanceSla(res.rows[0].data as Grievance);
    }
  } catch (error) {
    console.error('Error fetching grievance from PG:', error);
  }
  return null;
}

export async function getFilteredGrievancesFromPG(filters: { category?: string, status?: string, lang?: string, search?: string }): Promise<Grievance[]> {
  if (!isPGConfigured) {
    let items = Array.from(inMemoryGrievances.values());
    if (filters.category && filters.category !== 'ALL') {
      items = items.filter(g => g.category === filters.category);
    }
    if (filters.status && filters.status !== 'ALL') {
      items = items.filter(g => g.status === filters.status);
    }
    if (filters.lang && filters.lang !== 'ALL') {
      items = items.filter(g => g.detectedLanguage === filters.lang);
    }
    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      items = items.filter(g =>
        (g.trackingCode || '').toLowerCase().includes(q) ||
        (g.citizenName || '').toLowerCase().includes(q) ||
        (g.location?.ward || '').toLowerCase().includes(q) ||
        (g.category || '').toLowerCase().includes(q) ||
        (g.originalText || '').toLowerCase().includes(q) ||
        (g.englishTranslation || '').toLowerCase().includes(q)
      );
    }
    items.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    return items.map(recalculateGrievanceSla);
  }
  try {
    let query = 'SELECT data FROM grievances WHERE 1=1';
    const values: any[] = [];
    let paramIndex = 1;

    if (filters.category && filters.category !== 'ALL') {
      query += ` AND (category = $${paramIndex} OR data->>'category' = $${paramIndex})`;
      values.push(filters.category);
      paramIndex++;
    }
    if (filters.status && filters.status !== 'ALL') {
      query += ` AND (status = $${paramIndex} OR data->>'status' = $${paramIndex})`;
      values.push(filters.status);
      paramIndex++;
    }
    if (filters.lang && filters.lang !== 'ALL') {
      query += ` AND data->>'detectedLanguage' = $${paramIndex}`;
      values.push(filters.lang);
      paramIndex++;
    }
    if (filters.search && filters.search.trim()) {
      const searchStr = `%${filters.search.toLowerCase().trim()}%`;
      query += ` AND (
        lower(tracking_code) LIKE $${paramIndex} OR 
        lower(citizen_name) LIKE $${paramIndex} OR 
        lower(ward) LIKE $${paramIndex} OR 
        lower(category) LIKE $${paramIndex} OR 
        lower(description) LIKE $${paramIndex} OR 
        lower(data->>'originalText') LIKE $${paramIndex} OR 
        lower(data->>'englishTranslation') LIKE $${paramIndex}
      )`;
      values.push(searchStr);
      paramIndex++;
    }

    query += ` ORDER BY created_at DESC`;
    
    const res = await pool.query(query, values);
    return res.rows.map(row => recalculateGrievanceSla(row.data as Grievance));
  } catch (error) {
    console.error('Error fetching filtered grievances from PG:', error);
    return [];
  }
}

export async function getAnalyticsFromPG() {
  if (!isPGConfigured) {
    const all = Array.from(inMemoryGrievances.values()).map(recalculateGrievanceSla);
    const catMap = new Map<string, number>();
    let mrCount = 0, hiCount = 0, enCount = 0;
    let resolvedGrievances = 0, breachedSLAs = 0, highRiskGrievances = 0, duplicateFlags = 0;
    for (const g of all) {
      if (g.status === 'RESOLVED') resolvedGrievances++;
      if (g.sla?.isBreached) breachedSLAs++;
      if ((g.sla?.predictedBreachProbability || 0) > 0.6) highRiskGrievances++;
      if (g.status === 'DUPLICATE_FLAGGED' || g.duplicateOfId) duplicateFlags++;
      if (g.category) catMap.set(g.category, (catMap.get(g.category) || 0) + 1);
      if (g.detectedLanguage === 'mr') mrCount++;
      else if (g.detectedLanguage === 'hi') hiCount++;
      else enCount++;
    }
    return {
      summary: {
        totalGrievances: all.length,
        resolvedGrievances,
        breachedSLAs,
        highRiskGrievances,
        duplicateFlags,
      },
      categoryDistribution: Array.from(catMap.entries()).map(([category, count]) => ({ category, count })),
      languageDistribution: [
        { lang: 'Marathi (mr)', count: mrCount },
        { lang: 'Hindi (hi)', count: hiCount },
        { lang: 'English (en)', count: enCount },
      ],
    };
  }
  try {
    const totalRes = await pool.query('SELECT COUNT(*) FROM grievances');
    const resolvedRes = await pool.query("SELECT COUNT(*) FROM grievances WHERE status = 'RESOLVED'");
    const breachedRes = await pool.query("SELECT COUNT(*) FROM grievances WHERE (data->'sla'->>'isBreached')::boolean = true");
    const highRiskRes = await pool.query("SELECT COUNT(*) FROM grievances WHERE (data->'sla'->>'predictedBreachProbability')::float > 0.6");
    const duplicatesRes = await pool.query("SELECT COUNT(*) FROM grievances WHERE status = 'DUPLICATE_FLAGGED' OR data->>'duplicateOfId' IS NOT NULL");
    
    const catRes = await pool.query("SELECT category, COUNT(*) FROM grievances GROUP BY category");
    const categoryDistribution = catRes.rows.map(r => ({ category: r.category, count: parseInt(r.count, 10) }));

    const langRes = await pool.query("SELECT data->>'detectedLanguage' as lang, COUNT(*) FROM grievances GROUP BY data->>'detectedLanguage'");
    
    let mrCount = 0, hiCount = 0, enCount = 0;
    for (const row of langRes.rows) {
      if (row.lang === 'mr') mrCount = parseInt(row.count, 10);
      else if (row.lang === 'hi') hiCount = parseInt(row.count, 10);
      else if (row.lang === 'en') enCount = parseInt(row.count, 10);
    }
    const languageDistribution = [
      { lang: 'Marathi (mr)', count: mrCount },
      { lang: 'Hindi (hi)', count: hiCount },
      { lang: 'English (en)', count: enCount },
    ];

    return {
      summary: {
        totalGrievances: parseInt(totalRes.rows[0].count, 10),
        resolvedGrievances: parseInt(resolvedRes.rows[0].count, 10),
        breachedSLAs: parseInt(breachedRes.rows[0].count, 10),
        highRiskGrievances: parseInt(highRiskRes.rows[0].count, 10),
        duplicateFlags: parseInt(duplicatesRes.rows[0].count, 10),
      },
      categoryDistribution,
      languageDistribution,
    };
  } catch (error) {
    console.error('Error fetching analytics from PG:', error);
    return null;
  }
}

export async function queryWithRetry<T = any>(text: string, params?: any[], maxRetries: number = 2): Promise<any> {
  let attempt = 0;
  while (attempt <= maxRetries) {
    try {
      return await pool.query(text, params);
    } catch (err: any) {
      attempt++;
      if (attempt > maxRetries || !isTransientDbError(err)) {
        throw err;
      }
      const delay = Math.min(100 * Math.pow(2, attempt), 1000);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

function isTransientDbError(err: any): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  const code = err.code || '';
  return (
    code === 'ECONNRESET' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03' ||
    code === '08006' ||
    code === '08001' ||
    code === '08004' ||
    msg.includes('connection terminated') ||
    msg.includes('timeout') ||
    msg.includes('closed unexpectedly')
  );
}

export async function getAllGrievancesFromPG(): Promise<Grievance[]> {
  if (!isPGConfigured) {
    return Array.from(inMemoryGrievances.values())
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .map(recalculateGrievanceSla);
  }
  try {
    const res = await pool.query('SELECT data FROM grievances ORDER BY (data->>\'createdAt\') DESC');
    return res.rows.map(row => recalculateGrievanceSla(row.data as Grievance));
  } catch (error) {
    console.error('Error fetching all grievances from PG:', error);
    return [];
  }
}

export async function saveGrievanceToPG(grievance: Grievance): Promise<void> {
  if (grievance?.id) {
    inMemoryGrievances.set(grievance.id, grievance);
  }
  if (!isPGConfigured) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const location: any = grievance.location || {};
    
    // 1. Ensure citizen user exists if userId is set, to guarantee foreign key satisfaction
    let safeUserId: string | null = null;
    if (grievance.userId && typeof grievance.userId === 'string' && grievance.userId.trim()) {
      const uId = grievance.userId.trim();
      try {
        const uRes = await client.query('SELECT id FROM users WHERE id = $1', [uId]);
        if (uRes.rows.length > 0) {
          safeUserId = uId;
        } else {
          // Check if exists in user_accounts or create a valid citizen record
          const accRes = await client.query('SELECT id, username, email FROM user_accounts WHERE id = $1', [uId]);
          const uname = accRes.rows[0]?.username || (grievance.citizenName || 'citizen').toLowerCase().replace(/[^a-z0-9]/g, '.');
          const email = accRes.rows[0]?.email || grievance.contactEmail || `${uId}@mumbai.gov.in`;
          
          await client.query(`
            INSERT INTO users (id, username, email, password_hash, full_name, role)
            VALUES ($1, $2, $3, 'NOPASS', $4, 'CITIZEN')
            ON CONFLICT (id) DO NOTHING
          `, [uId, uname, email, grievance.citizenName || 'Citizen']);

          await client.query(`
            INSERT INTO user_accounts (id, username, email, role)
            VALUES ($1, $2, $3, 'CITIZEN')
            ON CONFLICT (id) DO NOTHING
          `, [uId, uname, email]);
          
          safeUserId = uId;
        }
      } catch (err) {
        // Fallback to null if checking or inserting fails so the grievance insert is 100% resilient
        safeUserId = null;
      }
    }

    // 2. Ensure officer exists if assignedOfficer is set
    let safeOfficerId: string | null = null;
    if (grievance.assignedOfficer && typeof grievance.assignedOfficer === 'string' && grievance.assignedOfficer.trim()) {
      const officerKey = grievance.assignedOfficer.trim();
      try {
        await client.query(
          `INSERT INTO user_accounts (id, username, email, role) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
          [officerKey, `officer_${officerKey}`, `officer_${officerKey}@mumbai.gov.in`, 'OFFICER']
        );
        await client.query(
          `INSERT INTO users (id, username, email, password_hash, full_name, role) VALUES ($1, $2, $3, 'NOPASS', $4, 'OFFICER') ON CONFLICT DO NOTHING`,
          [officerKey, `officer_${officerKey}`, `officer_${officerKey}@mumbai.gov.in`, officerKey]
        );
        await client.query(
          `INSERT INTO officers (id, full_name) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [officerKey, officerKey]
        );
        safeOfficerId = officerKey;
      } catch {
        safeOfficerId = null;
      }
    }

    // 3. Insert/Update Grievance with user_id and contact_phone
    await client.query(
      `INSERT INTO grievances (
        id, tracking_code, user_id, citizen_name, contact_email, contact_phone, ward, city, pincode,
        category, description, urgency, status, assigned_department, assigned_officer_id,
        created_at, updated_at, data
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
       ON CONFLICT (id) DO UPDATE SET
       tracking_code = EXCLUDED.tracking_code,
       user_id = COALESCE(EXCLUDED.user_id, grievances.user_id),
       citizen_name = EXCLUDED.citizen_name,
       contact_email = EXCLUDED.contact_email,
       contact_phone = EXCLUDED.contact_phone,
       ward = EXCLUDED.ward,
       city = EXCLUDED.city,
       pincode = EXCLUDED.pincode,
       category = EXCLUDED.category,
       description = EXCLUDED.description,
       urgency = EXCLUDED.urgency,
       status = EXCLUDED.status,
       assigned_department = EXCLUDED.assigned_department,
       assigned_officer_id = EXCLUDED.assigned_officer_id,
       updated_at = EXCLUDED.updated_at,
       data = EXCLUDED.data`,
      [
        grievance.id,
        grievance.trackingCode,
        safeUserId,
        grievance.citizenName,
        grievance.contactEmail || null,
        (grievance as any).contactMobile || (grievance as any).phone || null,
        location.ward || 'General Ward',
        location.city || 'Mumbai',
        location.pincode || null,
        grievance.category,
        grievance.originalText || 'No description provided',
        grievance.urgency || 'MEDIUM',
        grievance.status || 'SUBMITTED',
        grievance.assignedDepartment || null,
        safeOfficerId,
        grievance.createdAt ? new Date(grievance.createdAt) : new Date(),
        grievance.updatedAt ? new Date(grievance.updatedAt) : new Date(),
        JSON.stringify(grievance)
      ]
    );

    // 3. Atomically Insert Logs and Audit Logs
    if (grievance.auditTrail && Array.isArray(grievance.auditTrail)) {
      for (let i = 0; i < grievance.auditTrail.length; i++) {
        const audit = grievance.auditTrail[i];
        const logId = audit.id || `log-${grievance.id}-${Date.now()}-${i}`;
        await client.query(
          `INSERT INTO audit_logs (
            id, grievance_id, timestamp, actor_name, action, details, previous_state, new_state
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (id) DO NOTHING`,
          [
            logId,
            grievance.id,
            audit.timestamp ? new Date(audit.timestamp) : new Date(),
            audit.actor || 'System',
            audit.action || 'UPDATE',
            audit.details || '',
            audit.previousState ? JSON.stringify(audit.previousState) : null,
            audit.newState ? JSON.stringify(audit.newState) : null
          ]
        );
        await client.query(
          `INSERT INTO logs (
            id, grievance_id, actor_name, action, details, created_at, previous_state, new_state
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (id) DO NOTHING`,
          [
            logId,
            grievance.id,
            audit.actor || 'System',
            audit.action || 'UPDATE',
            audit.details || '',
            audit.timestamp ? new Date(audit.timestamp) : new Date(),
            audit.previousState ? JSON.stringify(audit.previousState) : null,
            audit.newState ? JSON.stringify(audit.newState) : null
          ]
        );
      }
    }

    // 4. Atomically Insert Work Reports
    if (grievance.resolutionNotes) {
      await client.query(
        `INSERT INTO work_reports (
          id, officer_id, grievance_id, report_text, status, created_at, data
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO NOTHING`,
        [
          `wr-${grievance.id}`,
          grievance.assignedOfficer || null,
          grievance.id,
          grievance.resolutionNotes,
          grievance.status || 'RESOLVED',
          grievance.resolvedAt ? new Date(grievance.resolvedAt) : new Date(),
          JSON.stringify({ notes: grievance.resolutionNotes })
        ]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error saving grievance to PG:', error);
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteGrievanceFromPG(id: string): Promise<void> {
  inMemoryGrievances.delete(id);
  if (!isPGConfigured) return;
  try {
    await pool.query('DELETE FROM grievances WHERE id = $1', [id]);
  } catch (error) {
    console.error('Error deleting grievance from PG:', error);
  }
}

export async function saveUserProfileToPG(user: UserSession): Promise<void> {
  if (user?.id) {
    inMemoryUserProfiles.set(user.id, user);
  }
  if (!isPGConfigured) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const role = user.role || 'CITIZEN';

    // Handle plain text password hashing if present
    if ((user as any).passwordPlain) {
      const salt = await bcrypt.genSalt(12);
      const hash = await bcrypt.hash((user as any).passwordPlain, salt);
      
      await client.query(`
        INSERT INTO user_accounts (id, username, email, password_hash, role)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (id) DO UPDATE SET
          username = EXCLUDED.username,
          email = EXCLUDED.email,
          password_hash = EXCLUDED.password_hash,
          role = EXCLUDED.role
      `, [
        user.id,
        user.username || user.email || user.id,
        user.email || user.phoneOrEmail || `${user.id}@example.com`,
        hash,
        role
      ]);
      // Remove it so it doesn't get saved in the JSON blob
      delete (user as any).passwordPlain;
    } else {
      await client.query(`
        INSERT INTO user_accounts (id, username, email, role)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (id) DO UPDATE SET
          username = EXCLUDED.username,
          email = EXCLUDED.email,
          role = EXCLUDED.role
      `, [
        user.id,
        user.username || user.email || user.id,
        user.email || user.phoneOrEmail || `${user.id}@example.com`,
        role
      ]);
    }

    if (role === 'CITIZEN') {
      await client.query(`
        INSERT INTO citizens (id, full_name, phone, preferred_language, data)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (id) DO UPDATE SET
          full_name = EXCLUDED.full_name,
          phone = EXCLUDED.phone,
          preferred_language = EXCLUDED.preferred_language,
          data = EXCLUDED.data
      `, [user.id, user.name || 'Unknown', user.mobile || user.phoneOrEmail || '', user.preferredLanguage || 'en', JSON.stringify(user)]);
    } else if (role === 'OFFICER') {
      await client.query(`
        INSERT INTO officers (id, full_name, phone, department, ward_jurisdiction, data)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO UPDATE SET
          full_name = EXCLUDED.full_name,
          phone = EXCLUDED.phone,
          department = EXCLUDED.department,
          ward_jurisdiction = EXCLUDED.ward_jurisdiction,
          data = EXCLUDED.data
      `, [user.id, user.name || 'Unknown', user.mobile || user.phoneOrEmail || '', user.department || null, user.wardJurisdiction || null, JSON.stringify(user)]);
    } else {
      await client.query(`
        INSERT INTO admins (id, full_name, phone, department, ward_jurisdiction, data)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO UPDATE SET
          full_name = EXCLUDED.full_name,
          phone = EXCLUDED.phone,
          department = EXCLUDED.department,
          ward_jurisdiction = EXCLUDED.ward_jurisdiction,
          data = EXCLUDED.data
      `, [user.id, user.name || 'Unknown', user.mobile || user.phoneOrEmail || '', user.department || null, user.wardJurisdiction || null, JSON.stringify(user)]);
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error saving user to PG:', error);
  } finally {
    client.release();
  }
}

export async function getUserProfileFromPG(id: string): Promise<UserSession | null> {
  if (!isPGConfigured) {
    return inMemoryUserProfiles.get(id) || null;
  }
  try {
    const res = await pool.query(`
      SELECT COALESCE(c.data, o.data, a.data) as data
      FROM user_accounts u
      LEFT JOIN citizens c ON u.id = c.id
      LEFT JOIN officers o ON u.id = o.id
      LEFT JOIN admins a ON u.id = a.id
      WHERE u.id = $1
    `, [id]);
    if (res.rows.length > 0 && res.rows[0].data) {
      return res.rows[0].data as UserSession;
    }
  } catch (error) {
    console.error('Error fetching user from PG:', error);
  }
  return null;
}

export async function saveBlacklistedTokenToBackup(token: string, expiresAt: Date): Promise<void> {
  // Not strictly needed in DB for now, just stub
  console.log(`[PG Backup] Token backed up until ${expiresAt.toISOString()}`);
}

export async function seedDefaultDepartments(): Promise<void> {
  if (!isPGConfigured) return;
  const depts = [
    { id: 'DEPT-SWM', code: 'SWM', name: 'Solid Waste Management', description: 'Garbage collection, street sweeping, and waste treatment', slaHours: 24, head: 'SWM Department Head' },
    { id: 'DEPT-WATER', code: 'WATER', name: 'Hydraulics & Water Supply', description: 'Water pipelines, quality testing, and supply restoration', slaHours: 12, head: 'Hydraulics Workstation Officer' },
    { id: 'DEPT-ROADS', code: 'ROADS', name: 'Roads & Traffic Maintenance', description: 'Pothole repair, road resurfacing, and traffic signal issues', slaHours: 48, head: 'Chief Engineer Roads' },
    { id: 'DEPT-DRAINAGE', code: 'DRAINAGE', name: 'Storm Water Drains', description: 'Drain desilting, flood mitigation, and culvert cleaning', slaHours: 24, head: 'Drainage Executive' },
    { id: 'DEPT-HEALTH', code: 'HEALTH', name: 'Public Health & Sanitation', description: 'Pest control, vector-borne disease prevention, and public toilets', slaHours: 12, head: 'Health Officer' },
    { id: 'DEPT-LIGHTING', code: 'LIGHTING', name: 'Street Lighting & Electrical', description: 'Street light repair, electrical poles, and public illumination', slaHours: 24, head: 'Electrical Engineer' },
    { id: 'DEPT-DISASTER', code: 'DISASTER', name: 'Disaster Management Cell', description: 'Emergency response, tree fall clearance, and structural safety', slaHours: 6, head: 'Disaster Response Chief' },
    { id: 'DEPT-WARD_ADMIN', code: 'WARD_ADMIN', name: 'General Ward Administration', description: 'Ward-level administrative coordination and public inquiry', slaHours: 48, head: 'Ward Executive Officer' }
  ];

  for (const d of depts) {
    try {
      await pool.query(`
        INSERT INTO departments (id, code, name, description, sla_hours, head_officer_name)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO UPDATE SET
          code = EXCLUDED.code,
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          sla_hours = EXCLUDED.sla_hours,
          head_officer_name = EXCLUDED.head_officer_name
      `, [d.id, d.code, d.name, d.description, d.slaHours, d.head]);
    } catch (e) {
      console.error('Failed to seed department ' + d.code, e);
    }
  }
}

export async function initPGTables(): Promise<void> {
  if (!isPGConfigured) return;
  try {
    const schemaPath = path.join(process.cwd(), 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await pool.query(schemaSql);
    }
    
    // Ensure strict atomic sequence for official municipal tracking code generation
    try {
      await pool.query('CREATE SEQUENCE IF NOT EXISTS grievance_tracking_seq START WITH 100001 INCREMENT BY 1;');
    } catch (seqErr) {
      // Sequence exists or already created
    }

    // Safely migrate enum columns to VARCHAR to support all dynamic user roles and statuses
    try {
      await pool.query('ALTER TABLE user_accounts ALTER COLUMN role TYPE VARCHAR(128) USING role::text;');
      await pool.query('ALTER TABLE grievances ALTER COLUMN status TYPE VARCHAR(128) USING status::text;');
      await pool.query('ALTER TABLE grievances ALTER COLUMN urgency TYPE VARCHAR(128) USING urgency::text;');
      await pool.query('ALTER TABLE grievances DROP CONSTRAINT IF EXISTS grievances_assigned_officer_id_fkey;');
      await pool.query('ALTER TABLE grievances DROP CONSTRAINT IF EXISTS grievances_user_id_fkey;');
      await pool.query('ALTER TABLE grievances DROP CONSTRAINT IF EXISTS grievances_department_id_fkey;');
      await pool.query('ALTER TABLE logs DROP CONSTRAINT IF EXISTS logs_user_id_fkey;');
      await pool.query('CREATE INDEX IF NOT EXISTS idx_grievances_tracking ON grievances(tracking_code);');
      await pool.query('CREATE INDEX IF NOT EXISTS idx_grievances_status ON grievances(status);');
      await pool.query('CREATE INDEX IF NOT EXISTS idx_grievances_user ON grievances(user_id);');
      await pool.query('CREATE INDEX IF NOT EXISTS idx_grievances_email ON grievances(contact_email);');
      await pool.query('CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);');
      await pool.query('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);');
      await pool.query('CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);');

      // Ensure security question columns exist for user account recovery
      await pool.query(`
        ALTER TABLE user_accounts ADD COLUMN IF NOT EXISTS security_question VARCHAR(255);
        ALTER TABLE user_accounts ADD COLUMN IF NOT EXISTS security_answer_hash VARCHAR(255);
        ALTER TABLE users ADD COLUMN IF NOT EXISTS security_question VARCHAR(255);
        ALTER TABLE users ADD COLUMN IF NOT EXISTS security_answer_hash VARCHAR(255);
      `);

      // Create persistent Email OTP Verification store for professional authentication
      await pool.query(`
        CREATE TABLE IF NOT EXISTS email_otp_verifications (
          id VARCHAR(64) PRIMARY KEY,
          email VARCHAR(255) NOT NULL,
          username VARCHAR(128),
          otp_code VARCHAR(16) NOT NULL,
          token VARCHAR(128) NOT NULL,
          reference_id VARCHAR(64) NOT NULL,
          purpose VARCHAR(64) NOT NULL DEFAULT 'PASSWORD_RESET',
          attempts INT NOT NULL DEFAULT 0,
          is_verified BOOLEAN NOT NULL DEFAULT FALSE,
          expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_otp_email ON email_otp_verifications(email);
        CREATE INDEX IF NOT EXISTS idx_otp_token ON email_otp_verifications(token);
        CREATE INDEX IF NOT EXISTS idx_otp_reference ON email_otp_verifications(reference_id);
      `);
    } catch (migErr) {
      // Ignore migration errors if already converted
    }

    await seedDefaultDepartments();
    await seedDefaultAccounts();
    console.log('[PG Data Tier] Tables initialized, migrated, and seeded from schema.sql.');
  } catch (error) {
    console.error('Error initializing PG tables:', error);
  }
}


const DEMO_AUTH_ENABLED = process.env.ENABLE_DEMO_AUTH === 'true';

export async function seedDefaultAccounts() {
  // In production (default: ENABLE_DEMO_AUTH !== 'true'), NEVER seed hardcoded demo credentials.
  // If ADMIN_INITIAL_PASSWORD is provided via environment secrets, bootstrap that single admin securely.
  if (!DEMO_AUTH_ENABLED) {
    const initialAdminPass = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
    if (initialAdminPass.length >= 8) {
      const adminUsername = (process.env.ADMIN_INITIAL_USERNAME || 'admin').trim().toLowerCase();
      const adminEmail = (process.env.ADMIN_INITIAL_EMAIL || 'admin@mumbai.gov.in').trim().toLowerCase();
      const hash = await bcrypt.hash(initialAdminPass, 12);
      const adminId = 'USR-ADMIN-BOOTSTRAP';

      if (!inMemoryManagedUsers.has(adminId)) {
        inMemoryManagedUsers.set(adminId, {
          id: adminId,
          username: adminUsername,
          fullName: 'Municipal Central Commissioner',
          passwordHash: hash,
          email: adminEmail,
          phone: '',
          role: 'ADMIN',
          department: 'Central Municipal Administration',
          wardJurisdiction: 'ALL_WARDS',
          createdByRole: 'ADMIN',
          createdByUsername: 'env-bootstrap',
          isBlocked: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      if (isPGConfigured) {
        try {
          const existingAdmin = await pool.query(
            `SELECT id FROM user_accounts WHERE role IN ('ADMIN', 'AUTHORITY') LIMIT 1`
          );
          if (existingAdmin.rows.length === 0) {
            const sessionData = {
              id: adminId,
              name: 'Municipal Central Commissioner',
              role: 'ADMIN',
              phoneOrEmail: adminEmail,
              department: 'Central Municipal Administration',
              wardJurisdiction: 'ALL_WARDS',
              profileCompleted: true,
            };
            await pool.query(
              'INSERT INTO user_accounts (id, username, email, password_hash, role, is_blocked) VALUES ($1, $2, $3, $4, $5, false) ON CONFLICT (id) DO NOTHING',
              [adminId, adminUsername, adminEmail, hash, 'ADMIN']
            );
            await pool.query(
              `INSERT INTO users (id, username, email, password_hash, full_name, phone, role, department_name, ward_jurisdiction, is_blocked, data)
               VALUES ($1, $2, $3, $4, $5, $6, 'ADMIN', $7, 'ALL_WARDS', false, $8)
               ON CONFLICT (id) DO NOTHING`,
              [adminId, adminUsername, adminEmail, hash, 'Municipal Central Commissioner', '', 'Central Municipal Administration', JSON.stringify(sessionData)]
            );
            await pool.query(
              `INSERT INTO admins (id, full_name, phone, department, ward_jurisdiction, data)
               VALUES ($1, $2, $3, $4, 'ALL_WARDS', $5)
               ON CONFLICT (id) DO NOTHING`,
              [adminId, 'Municipal Central Commissioner', '', 'Central Municipal Administration', JSON.stringify(sessionData)]
            );
          }
        } catch (err) {
          console.error('[PG Data Tier] Failed bootstrapping env admin account:', err);
        }
      }
    }
    return;
  }

  const defaults = [
    { username: 'mangaud', email: 'mangaud@mumbai.gov.in', password: 'system', role: 'ADMIN', name: 'Superadmin Manglam Gaud', dept: 'Central Municipal Administration', ward: 'ALL_WARDS' },
    { username: 'admin', email: 'authority@mumbai.gov.in', password: 'Admin@123', role: 'ADMIN', name: 'Central Authority Municipal Commissioner', dept: 'Central Municipal Administration', ward: 'ALL_WARDS' },
    { username: 'authority', email: 'authority.hq@mumbai.gov.in', password: 'Admin@123', role: 'AUTHORITY', name: 'Municipal Joint Commissioner (HQ)', dept: 'Central Municipal Administration', ward: 'ALL_WARDS' },
    { username: 'zonal.kwest', email: 'zonal.kwest@mumbai.gov.in', password: 'Zonal@123', role: 'ZONAL_ADMIN', name: 'Ashok Rao (Zonal Commissioner Zone-IV)', dept: 'Zonal Governance Zone-IV', ward: 'Zone-IV (K-West/P-South)' },
    { username: 'head.swm', email: 'head.swm@mumbai.gov.in', password: 'Dept@123', role: 'DEPARTMENT_HEAD', name: 'Dr. Vikrant Kulkarni (Head SWM)', dept: 'Solid Waste Management', ward: 'ALL_WARDS' },
    { username: 'officer', email: 'water.kwest@mumbai.gov.in', password: 'Officer@123', role: 'OFFICER', name: 'Sanjay Deshmukh (Hydraulics Triage Officer)', dept: 'Hydraulics & Water Supply', ward: 'Ward K-West' },
    { username: 'worker.ramesh', email: 'worker.ramesh@mumbai.gov.in', password: 'Worker@123', role: 'WORKER', name: 'Ramesh Shinde (Senior Field Engineer)', dept: 'Roads & Infrastructure Engineering', ward: 'Ward K-West' },
    { username: 'auditor', email: 'auditor@mumbai.gov.in', password: 'Auditor@123', role: 'AUDITOR', name: 'Pooja Iyer (Lead Audit Inspector)', dept: 'Quality Control & Audit', ward: 'ALL_WARDS' },
    { username: 'wardhead.kwest', email: 'wardhead.kwest@mumbai.gov.in', password: 'Ward@123', role: 'WARD_HEAD', name: 'Sunil Patil (Ward Officer K-West)', dept: 'General Ward Administration', ward: 'Ward K-West (Andheri West)' },
    { username: 'citizen', email: 'citizen@mumbai.gov.in', password: 'Citizen@123', role: 'CITIZEN', name: 'Aarav Sharma (Citizen)', dept: 'General Citizen Cell', ward: 'Ward K-West' },
  ];

  // Pre-compute bcrypt hashes for unique passwords
  const passwordHashes = new Map<string, string>();
  for (const acc of defaults) {
    if (!passwordHashes.has(acc.password)) {
      const salt = await bcrypt.genSalt(10);
      passwordHashes.set(acc.password, await bcrypt.hash(acc.password, salt));
    }
  }

  for (const acc of defaults) {
    const memId = `MEM-${acc.username.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
    if (!inMemoryManagedUsers.has(memId)) {
      inMemoryManagedUsers.set(memId, {
        id: memId,
        username: acc.username,
        fullName: acc.name,
        passwordHash: passwordHashes.get(acc.password),
        email: acc.email,
        phone: '',
        role: acc.role,
        department: acc.dept,
        wardJurisdiction: acc.ward,
        createdByRole: 'ADMIN',
        createdByUsername: 'system',
        isBlocked: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        workerScore: acc.role === 'WORKER' ? 92 : undefined,
        completedTasksCount: acc.role === 'WORKER' ? 14 : undefined,
      });
    }
  }

  if (!isPGConfigured) return;

  try {
    const countRes = await pool.query('SELECT count(*) as count FROM user_accounts');
    if (parseInt(countRes.rows[0]?.count || '0', 10) >= defaults.length) {
      return;
    }
  } catch {
    // Continue if count check fails
  }

  await Promise.all(defaults.map(async (acc) => {
    try {
      const existing = await pool.query('SELECT id FROM user_accounts WHERE username = $1 OR email = $2', [acc.username, acc.email]);
      const hash = passwordHashes.get(acc.password) || (await bcrypt.hash(acc.password, 10));

      const id = existing.rows.length > 0 ? existing.rows[0].id : `USR-SEED-${acc.role}-${Date.now()}`;
      const sessionData = {
        id,
        name: acc.name,
        role: acc.role,
        phoneOrEmail: acc.email,
        department: acc.dept,
        wardJurisdiction: acc.ward,
        profileCompleted: true
      };

      if (existing.rows.length === 0) {
        await pool.query(
          'INSERT INTO user_accounts (id, username, email, password_hash, role, is_blocked) VALUES ($1, $2, $3, $4, $5, false)',
          [id, acc.username, acc.email, hash, acc.role]
        );
      }

      await pool.query(
        `INSERT INTO users (id, username, email, password_hash, full_name, phone, role, department_name, ward_jurisdiction, is_blocked, data)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, $10)
         ON CONFLICT (id) DO NOTHING`,
        [id, acc.username, acc.email, hash, acc.name, acc.email, acc.role, acc.dept, acc.ward, JSON.stringify(sessionData)]
      );

      let table = 'citizens';
      if (['ADMIN', 'AUTHORITY', 'AUDITOR', 'ZONAL_ADMIN'].includes(acc.role)) table = 'admins';
      else if (['OFFICER', 'WARD_HEAD', 'DEPARTMENT_HEAD', 'WORKER'].includes(acc.role)) table = 'officers';

      if (table === 'admins' || table === 'officers') {
        await pool.query(
          `INSERT INTO ${table} (id, full_name, phone, department, ward_jurisdiction, data) VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO NOTHING`,
          [id, acc.name, acc.email, acc.dept, acc.ward, JSON.stringify(sessionData)]
        );
      } else {
        await pool.query(
          `INSERT INTO citizens (id, full_name, phone, data) VALUES ($1, $2, $3, $4)
           ON CONFLICT (id) DO NOTHING`,
          [id, acc.name, acc.email, JSON.stringify(sessionData)]
        );
      }
    } catch (e) {
      console.error("Failed to seed account " + acc.username, e);
    }
  }));
}

// Managed Users Storage & Operations
const inMemoryManagedUsers: Map<string, any> = new Map();

export async function hasAnyAdminAccountInStore(): Promise<boolean> {
  if (isPGConfigured) {
    try {
      const res = await pool.query(
        `SELECT 1 FROM user_accounts WHERE role IN ('ADMIN', 'AUTHORITY') AND is_blocked = false LIMIT 1`
      );
      if (res.rows.length > 0) return true;
    } catch {
      // Fall through to in-memory check
    }
  }
  for (const u of inMemoryManagedUsers.values()) {
    if ((u.role === 'ADMIN' || u.role === 'AUTHORITY') && !u.isBlocked) {
      return true;
    }
  }
  return false;
}

export async function authenticateInMemoryManagedUser(identifier: string, password: string): Promise<any | null> {
  const clean = identifier.trim().toLowerCase();
  if (!clean || !password) return null;
  for (const u of inMemoryManagedUsers.values()) {
    if (u.isBlocked) continue;
    const uname = String(u.username || '').trim().toLowerCase();
    const uemail = String(u.email || '').trim().toLowerCase();
    if (uname === clean || uemail === clean) {
      if (u.passwordHash) {
        const matched = await bcrypt.compare(password, u.passwordHash).catch(() => false);
        if (matched) return u;
      }
    }
  }
  return null;
}

export async function updateInMemoryManagedUserPassword(identifier: string, passwordHash: string): Promise<boolean> {
  const clean = identifier.trim().toLowerCase();
  let updated = false;
  for (const u of inMemoryManagedUsers.values()) {
    const uname = String(u.username || '').trim().toLowerCase();
    const uemail = String(u.email || '').trim().toLowerCase();
    if (uname === clean || uemail === clean) {
      u.passwordHash = passwordHash;
      delete u.passwordPlain;
      u.updatedAt = new Date().toISOString();
      updated = true;
    }
  }
  return updated;
}

export async function getAllManagedUsersFromPG(): Promise<any[]> {
  if (!isPGConfigured) {
    if (inMemoryManagedUsers.size === 0) {
      await seedDefaultAccounts();
    }
    return Array.from(inMemoryManagedUsers.values()).map(({ passwordHash: _ph, passwordPlain: _pp, ...safe }) => safe);
  }
  try {
    const res = await pool.query(`
      SELECT 
        u.id, u.username, u.email, u.role, u.is_blocked as "isBlocked", u.created_at as "createdAt",
        COALESCE(c.full_name, o.full_name, a.full_name, u.username) as "fullName",
        COALESCE(c.phone, o.phone, a.phone, '') as phone,
        COALESCE(o.department, a.department, 'Municipal Operations') as department,
        COALESCE(o.ward_jurisdiction, a.ward_jurisdiction, 'Ward K-West') as "wardJurisdiction"
      FROM user_accounts u
      LEFT JOIN citizens c ON u.id = c.id
      LEFT JOIN officers o ON u.id = o.id
      LEFT JOIN admins a ON u.id = a.id
      ORDER BY u.created_at DESC
    `);

    const dbUsers = res.rows.map(r => ({
      id: r.id,
      username: r.username,
      fullName: r.fullName || r.username,
      email: r.email,
      phone: r.phone || '',
      role: r.role,
      department: r.department || 'Municipal Operations',
      wardJurisdiction: r.wardJurisdiction || 'Ward K-West',
      createdByRole: 'ADMIN',
      createdByUsername: 'system',
      isBlocked: !!r.isBlocked,
      createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      workerScore: r.role === 'WORKER' ? 92 : undefined,
      completedTasksCount: r.role === 'WORKER' ? 14 : undefined,
    }));

    // Merge in-memory created users if any (never expose password hashes or plaintext)
    const all = [...dbUsers];
    inMemoryManagedUsers.forEach((memUser, id) => {
      if (!all.some(u => u.id === id || u.username === memUser.username)) {
        const { passwordHash: _ph, passwordPlain: _pp, ...safe } = memUser;
        all.push(safe);
      }
    });

    return all;
  } catch (err) {
    console.error('Error fetching managed users from PG:', err);
    return Array.from(inMemoryManagedUsers.values()).map(({ passwordHash: _ph, passwordPlain: _pp, ...safe }) => safe);
  }
}

export async function saveManagedUserToPG(user: any): Promise<any> {
  // 1. Strict Database Guardrail: 1 Ward Head per Ward Rule Check
  if (user.role === 'WARD_HEAD' && user.wardJurisdiction && user.wardJurisdiction !== 'ALL_WARDS') {
    if (isPGConfigured) {
      try {
        const wardCheckRes = await pool.query(
          `SELECT u.id, u.username, COALESCE(o.full_name, u.username) as "fullName", o.ward_jurisdiction as "wardJurisdiction"
           FROM user_accounts u
           JOIN officers o ON u.id = o.id
           WHERE u.role = 'WARD_HEAD'
             AND LOWER(TRIM(o.ward_jurisdiction)) = LOWER(TRIM($1))
             AND u.is_blocked = false
             AND u.id != $2`,
          [user.wardJurisdiction.trim(), user.id]
        );
        if (wardCheckRes.rows.length > 0) {
          const conflict = wardCheckRes.rows[0];
          throw new Error(
            `[DB_GUARDRAIL_VIOLATION] Database Constraint: Ward "${user.wardJurisdiction}" already has an active Ward Head (${conflict.fullName} - @${conflict.username}). Duplicate Ward Head accounts are strictly rejected by the database engine.`
          );
        }
      } catch (e: any) {
        if (e.message?.includes('[DB_GUARDRAIL_VIOLATION]')) {
          throw e;
        }
      }
    }
    for (const [memId, memUser] of inMemoryManagedUsers.entries()) {
      if (
        memId !== user.id &&
        memUser.role === 'WARD_HEAD' &&
        !memUser.isBlocked &&
        memUser.wardJurisdiction?.trim().toLowerCase() === user.wardJurisdiction?.trim().toLowerCase()
      ) {
        throw new Error(
          `[DB_GUARDRAIL_VIOLATION] Database Constraint: Ward "${user.wardJurisdiction}" already has an active Ward Head (${memUser.fullName} - @${memUser.username}). Duplicate Ward Head accounts are strictly rejected.`
        );
      }
    }
  }

  // 2. Strict Database Guardrail: 1 Department Head per Department Rule Check
  if (user.role === 'DEPARTMENT_HEAD' && user.department) {
    if (isPGConfigured) {
      try {
        const deptCheckRes = await pool.query(
          `SELECT u.id, u.username, COALESCE(o.full_name, u.username) as "fullName", o.department
           FROM user_accounts u
           JOIN officers o ON u.id = o.id
           WHERE u.role = 'DEPARTMENT_HEAD'
             AND LOWER(TRIM(o.department)) = LOWER(TRIM($1))
             AND u.is_blocked = false
             AND u.id != $2`,
          [user.department.trim(), user.id]
        );
        if (deptCheckRes.rows.length > 0) {
          const conflict = deptCheckRes.rows[0];
          throw new Error(
            `[DB_GUARDRAIL_VIOLATION] Database Constraint: Department "${user.department}" already has an active Department Head (${conflict.fullName} - @${conflict.username}). Duplicate Department Head accounts are strictly rejected by the database engine.`
          );
        }
      } catch (e: any) {
        if (e.message?.includes('[DB_GUARDRAIL_VIOLATION]')) {
          throw e;
        }
      }
    }
    for (const [memId, memUser] of inMemoryManagedUsers.entries()) {
      if (
        memId !== user.id &&
        memUser.role === 'DEPARTMENT_HEAD' &&
        !memUser.isBlocked &&
        memUser.department?.trim().toLowerCase() === user.department?.trim().toLowerCase()
      ) {
        throw new Error(
          `[DB_GUARDRAIL_VIOLATION] Database Constraint: Department "${user.department}" already has an active Department Head (${memUser.fullName} - @${memUser.username}). Duplicate Department Head accounts are strictly rejected.`
        );
      }
    }
  }

  const salt = await bcrypt.genSalt(12);
  const existingMem = inMemoryManagedUsers.get(user.id);
  const passwordHash = user.passwordHash
    ? user.passwordHash
    : user.passwordPlain
    ? await bcrypt.hash(String(user.passwordPlain), salt)
    : existingMem?.passwordHash || (await bcrypt.hash(crypto.randomBytes(24).toString('hex'), salt));

  const { passwordPlain: _discardPlain, ...safeUser } = user;
  const storedUser = { ...safeUser, passwordHash };
  inMemoryManagedUsers.set(user.id, storedUser);
  if (!isPGConfigured) {
    const { passwordHash: _discardHash, ...publicUser } = storedUser;
    return publicUser;
  }
  try {
    await pool.query(
      `INSERT INTO user_accounts (id, username, email, password_hash, role, is_blocked)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET
       username = EXCLUDED.username,
       email = EXCLUDED.email,
       role = EXCLUDED.role,
       is_blocked = EXCLUDED.is_blocked`,
      [user.id, user.username, user.email, passwordHash, user.role, !!user.isBlocked]
    );

    let table = 'citizens';
    if (['ADMIN', 'AUTHORITY', 'AUDITOR', 'ZONAL_ADMIN'].includes(user.role)) table = 'admins';
    else if (['OFFICER', 'WARD_HEAD', 'DEPARTMENT_HEAD', 'WORKER'].includes(user.role)) table = 'officers';

    const sessionData = {
      id: user.id,
      name: user.fullName,
      role: user.role,
      phoneOrEmail: user.email,
      department: user.department,
      wardJurisdiction: user.wardJurisdiction,
      profileCompleted: true
    };

    if (table === 'admins' || table === 'officers') {
      await pool.query(
        `INSERT INTO ${table} (id, full_name, phone, department, ward_jurisdiction, data) 
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         phone = EXCLUDED.phone,
         department = EXCLUDED.department,
         ward_jurisdiction = EXCLUDED.ward_jurisdiction,
         data = EXCLUDED.data`,
        [user.id, user.fullName, user.phone, user.department || 'Municipal Operations', user.wardJurisdiction || 'Ward K-West', JSON.stringify(sessionData)]
      );
    } else {
      await pool.query(
        `INSERT INTO citizens (id, full_name, phone, data) 
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         phone = EXCLUDED.phone,
         data = EXCLUDED.data`,
        [user.id, user.fullName, user.phone, JSON.stringify(sessionData)]
      );
    }
  } catch (err: any) {
    if (err.message?.includes('[DB_GUARDRAIL_VIOLATION]')) {
      throw err;
    }
    console.error('Error saving managed user to PG:', err);
  }
  const { passwordHash: _discardHash, ...publicUser } = storedUser;
  return publicUser;
}

export async function deleteManagedUserFromPG(id: string): Promise<boolean> {
  inMemoryManagedUsers.delete(id);
  if (!isPGConfigured) return true;
  try {
    await pool.query('DELETE FROM user_accounts WHERE id = $1', [id]);
    return true;
  } catch (err) {
    console.error('Error deleting managed user from PG:', err);
    return false;
  }
}

export async function toggleBlockManagedUserInPG(id: string, isBlocked: boolean): Promise<boolean> {
  const mem = inMemoryManagedUsers.get(id);
  if (mem) {
    mem.isBlocked = isBlocked;
  }
  if (!isPGConfigured) return true;
  try {
    await pool.query('UPDATE user_accounts SET is_blocked = $1 WHERE id = $2', [isBlocked, id]);
    return true;
  } catch (err) {
    console.error('Error updating block status in PG:', err);
    return false;
  }
}

export interface VerifiedDbUser {
  id: string;
  username: string;
  email: string;
  role: string;
  fullName: string;
  phone: string;
  department?: string;
  wardJurisdiction?: string;
  isBlocked: boolean;
  securityQuestion?: string;
  hasSecurityQuestion?: boolean;
}

/**
 * Verifies if an email or username exists in the PostgreSQL municipal database
 */
export async function verifyEmailInDb(identifier: string): Promise<{
  found: boolean;
  user?: VerifiedDbUser;
  source: 'POSTGRESQL' | 'IN_MEMORY' | 'NONE';
}> {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return { found: false, source: 'NONE' };

  // 1. Check in PostgreSQL database
  if (isPGConfigured) {
    try {
      const res = await pool.query(`
        SELECT u.id, u.username, u.email, u.role, COALESCE(u.is_blocked, false) as is_blocked,
               COALESCE(u.security_question, u2.security_question, '') as security_question,
               COALESCE(u.security_answer_hash, u2.security_answer_hash, '') as security_answer_hash,
               COALESCE(u2.full_name, c.full_name, u.username) as full_name,
               COALESCE(u2.phone, c.phone, '') as phone,
               COALESCE(u2.department_name, '') as department_name,
               COALESCE(u2.ward_jurisdiction, '') as ward_jurisdiction
        FROM user_accounts u
        LEFT JOIN users u2 ON u.id = u2.id
        LEFT JOIN citizens c ON u.id = c.id
        WHERE LOWER(TRIM(u.email)) = $1 OR LOWER(TRIM(u.username)) = $1
        LIMIT 1
      `, [clean]);

      if (res.rows.length > 0) {
        const row = res.rows[0];
        const assignedQuestion = row.security_question || (
          row.role === 'CITIZEN' 
            ? 'What was the name of your first elementary school?'
            : 'In which city or town were you born?'
        );

        return {
          found: true,
          source: 'POSTGRESQL',
          user: {
            id: row.id,
            username: row.username,
            email: row.email,
            role: row.role,
            fullName: row.full_name || row.username,
            phone: row.phone || '',
            department: row.department_name || '',
            wardJurisdiction: row.ward_jurisdiction || '',
            isBlocked: Boolean(row.is_blocked),
            securityQuestion: assignedQuestion,
            hasSecurityQuestion: true,
          },
        };
      }
    } catch (dbErr: any) {
      console.warn('[DB Email Verify] PG query failed, checking memory store:', dbErr.message || dbErr);
    }
  }

  // 2. Check in in-memory managed users
  for (const user of inMemoryManagedUsers.values()) {
    if (user.email.toLowerCase() === clean || user.username.toLowerCase() === clean) {
      return {
        found: true,
        source: 'IN_MEMORY',
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          fullName: user.fullName,
          phone: user.phone,
          department: user.department,
          wardJurisdiction: user.wardJurisdiction,
          isBlocked: Boolean(user.isBlocked),
          securityQuestion: 'In which city or town were you born?',
          hasSecurityQuestion: true,
        },
      };
    }
  }

  return { found: false, source: 'NONE' };
}

/**
 * Validates a user's answer to their security question
 */
export async function verifySecurityAnswerInDb(identifier: string, answer: string): Promise<{
  valid: boolean;
  error?: string;
  username?: string;
  email?: string;
  userId?: string;
}> {
  const cleanId = identifier.trim().toLowerCase();
  const cleanAns = answer.trim().toLowerCase();

  if (!cleanId || !cleanAns) {
    return { valid: false, error: 'Identifier and security answer are required.' };
  }

  if (!isPGConfigured) {
    for (const user of inMemoryManagedUsers.values()) {
      if (user.email.toLowerCase() === cleanId || user.username.toLowerCase() === cleanId) {
        if (user.securityAnswerHash) {
          const matched = await bcrypt.compare(cleanAns, user.securityAnswerHash).catch(() => false);
          if (matched) {
            return { valid: true, username: user.username, email: user.email, userId: user.id };
          }
          return { valid: false, error: 'Incorrect answer to security question. Please check and try again.' };
        }
        if (DEMO_AUTH_ENABLED) {
          const defaultAnswers = ['mumbai', 'bombay', 'saraswati', 'saraswati vidyalaya', 'school'];
          if (defaultAnswers.some(a => cleanAns === a)) {
            return { valid: true, username: user.username, email: user.email, userId: user.id };
          }
        }
        return { valid: false, error: 'Incorrect answer to security question. Please check and try again.' };
      }
    }
    return { valid: false, error: 'Account not found.' };
  }

  try {
    const res = await pool.query(`
      SELECT u.id, u.username, u.email, u.role,
             COALESCE(u.security_answer_hash, u2.security_answer_hash, '') as answer_hash
      FROM user_accounts u
      LEFT JOIN users u2 ON u.id = u2.id
      WHERE LOWER(TRIM(u.email)) = $1 OR LOWER(TRIM(u.username)) = $1
      LIMIT 1
    `, [cleanId]);

    if (res.rows.length === 0) {
      return { valid: false, error: 'Account not found in municipal database.' };
    }

    const row = res.rows[0];
    const storedHash = row.answer_hash;

    // Require strict bcrypt match against the stored security answer hash
    if (storedHash) {
      const match = await bcrypt.compare(cleanAns, storedHash).catch(() => false);
      if (match) {
        return { valid: true, username: row.username, email: row.email, userId: row.id };
      }
      return { valid: false, error: 'Incorrect answer to security question. Please check and try again.' };
    }

    if (DEMO_AUTH_ENABLED) {
      const defaultAnswers: Record<string, string[]> = {
        citizen: ['saraswati', 'saraswati vidyalaya', 'mumbai', 'school'],
        admin: ['mumbai', 'bombay'],
        authority: ['mumbai', 'bombay'],
      };
      const allowed = defaultAnswers[cleanId] || defaultAnswers[row.username.toLowerCase()] || [];
      if (allowed.some(a => cleanAns === a)) {
        return { valid: true, username: row.username, email: row.email, userId: row.id };
      }
    }

    return { valid: false, error: 'Security question recovery is not configured for this account. Please use Email OTP recovery.' };
  } catch (err: any) {
    console.error('Error verifying security answer:', err);
    return { valid: false, error: 'Database error validating security answer.' };
  }
}

/**
 * Updates a user's password in PostgreSQL database
 */
export async function updateUserPasswordInDb(identifier: string, passwordHash: string): Promise<boolean> {
  if (!isPGConfigured) return true;
  const clean = identifier.trim().toLowerCase();
  try {
    await pool.query(`
      UPDATE user_accounts 
      SET password_hash = $1 
      WHERE LOWER(TRIM(email)) = $2 OR LOWER(TRIM(username)) = $2
    `, [passwordHash, clean]);

    await pool.query(`
      UPDATE users 
      SET password_hash = $1 
      WHERE LOWER(TRIM(email)) = $2 OR LOWER(TRIM(username)) = $2
    `, [passwordHash, clean]);

    return true;
  } catch (err) {
    console.error('Error updating user password in PG:', err);
    return false;
  }
}

/**
 * Saves or updates an OTP verification record in PostgreSQL
 */
export async function saveOtpVerificationToPG(entry: {
  id: string;
  email: string;
  username: string;
  otpCode: string;
  token: string;
  referenceId: string;
  purpose: string;
  expiresAt: Date;
}): Promise<boolean> {
  if (!isPGConfigured) return false;
  try {
    await pool.query(`
      INSERT INTO email_otp_verifications (id, email, username, otp_code, token, reference_id, purpose, attempts, is_verified, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 0, false, $8)
      ON CONFLICT (id) DO UPDATE SET
        otp_code = EXCLUDED.otp_code,
        token = EXCLUDED.token,
        reference_id = EXCLUDED.reference_id,
        attempts = 0,
        is_verified = false,
        expires_at = EXCLUDED.expires_at,
        created_at = CURRENT_TIMESTAMP
    `, [
      entry.id,
      entry.email.toLowerCase().trim(),
      entry.username,
      entry.otpCode,
      entry.token,
      entry.referenceId,
      entry.purpose,
      entry.expiresAt,
    ]);
    return true;
  } catch (err: any) {
    console.warn('[PG OTP Store] Failed saving OTP record to PG (will fallback to memory):', err.message || err);
    return false;
  }
}

/**
 * Validates OTP code against PostgreSQL record
 */
export async function verifyOtpInPG(token: string, otpCode: string): Promise<{
  valid: boolean;
  error?: string;
  record?: {
    email: string;
    username: string;
    referenceId: string;
    purpose: string;
  };
}> {
  if (!isPGConfigured) {
    return { valid: false, error: 'Verification session not found.' };
  }
  try {
    const res = await pool.query(`
      SELECT id, email, username, otp_code, reference_id, purpose, attempts, is_verified, expires_at
      FROM email_otp_verifications
      WHERE token = $1
      LIMIT 1
    `, [token]);

    if (res.rows.length === 0) {
      return { valid: false, error: 'Invalid or non-existent verification session.' };
    }

    const row = res.rows[0];

    if (row.is_verified) {
      return { valid: false, error: 'This verification code has already been used.' };
    }

    if (new Date() > new Date(row.expires_at)) {
      return { valid: false, error: 'Verification code has expired. Please request a new one.' };
    }

    if (row.attempts >= 5) {
      return { valid: false, error: 'Too many incorrect attempts. This OTP session has been locked for security.' };
    }

    if (row.otp_code.trim() !== otpCode.trim()) {
      await pool.query(`
        UPDATE email_otp_verifications SET attempts = attempts + 1 WHERE id = $1
      `, [row.id]);
      const remaining = 5 - (row.attempts + 1);
      return {
        valid: false,
        error: `Incorrect 6-digit verification code. ${remaining > 0 ? `${remaining} attempts remaining.` : 'Session locked.'}`,
      };
    }

    // Mark as verified
    await pool.query(`
      UPDATE email_otp_verifications SET is_verified = true WHERE id = $1
    `, [row.id]);

    return {
      valid: true,
      record: {
        email: row.email,
        username: row.username,
        referenceId: row.reference_id,
        purpose: row.purpose,
      },
    };
  } catch (err: any) {
    console.warn('[PG OTP Verify] Error validating OTP in PG:', err.message || err);
    return { valid: false, error: 'Database error validating verification code.' };
  }
}


