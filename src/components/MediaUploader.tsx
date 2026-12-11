import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  FileText,
  Video,
  Image as ImageIcon,
  X,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Eye,
  FileCheck
} from 'lucide-react';
import { MediaAttachment } from '../types';
import { securityGuard, RATE_LIMITS } from '../lib/security';
import { useLanguage } from '../context/LanguageContext';

interface MediaUploaderProps {
  attachments: MediaAttachment[];
  onChange: (attachments: MediaAttachment[]) => void;
  uploaderRole?: 'CITIZEN' | 'OFFICER' | 'ADMIN' | 'ZONAL_ADMIN' | 'WORKER' | 'WARD_HEAD' | 'DEPARTMENT_HEAD' | 'AUTHORITY' | 'AUDITOR';
  maxSizeBytes?: number; // Default 1 MB = 1 * 1024 * 1024
  maxFiles?: number;
  label?: string;
}

export const MediaUploader: React.FC<MediaUploaderProps> = ({
  attachments,
  onChange,
  uploaderRole = 'CITIZEN',
  maxSizeBytes = 1 * 1024 * 1024, // 1 MB
  label,
}) => {
  const { t, language } = useLanguage();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Clean up camera stream on unmount or closing
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [cameraStream]);

  // Start live webcam feed
  const startCamera = async () => {
    setErrorMessage(null);
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setCameraStream(stream);
      setIsCameraActive(true);

      // Attach stream to video tag
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch((err) => console.warn('Video play err:', err));
        }
      }, 100);
    } catch (err: any) {
      console.error('Camera access error:', err);
      setCameraError('Camera access unavailable or permission denied. You can still upload files directly.');
    }
  };

  // Stop camera feed
  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
  };

  // Capture snapshot photo from video stream
  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    // Approximate size in bytes from base64
    const approximateSize = Math.round((dataUrl.length * 3) / 4);

    const newAttachment: MediaAttachment = {
      id: `ATT-LIVE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type: 'IMAGE',
      url: dataUrl,
      name: `live_capture_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '_')}.jpg`,
      sizeBytes: approximateSize,
      uploadedBy: uploaderRole,
      uploadedAt: new Date().toISOString(),
      isLiveCapture: true,
    };

    onChange([...attachments, newAttachment]);
    stopCamera();
  };

  // Process selected file (Image, Video, PDF)
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);

    // Rate limit upload attempts
    const rateCheck = securityGuard.checkRateLimit('file_upload', RATE_LIMITS.FILE_UPLOAD);
    if (!rateCheck.allowed) {
      setErrorMessage(rateCheck.reason || 'Upload rate limit reached. Please wait a minute.');
      return;
    }

    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      // Validate file size, type and name safety
      const validation = securityGuard.validateFile(file, maxSizeBytes, [
        'image/jpeg', 'image/png', 'image/webp', 'image/gif',
        'video/mp4', 'video/webm', 'video/ogg',
        'application/pdf'
      ]);

      if (!validation.valid) {
        setErrorMessage(`File '${file.name}': ${validation.error}`);
        return;
      }

      let fileType: 'IMAGE' | 'VIDEO' | 'PDF' = 'IMAGE';
      if (file.type.includes('video')) {
        fileType = 'VIDEO';
      } else if (file.type.includes('pdf')) {
        fileType = 'PDF';
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        if (!dataUrl) return;

        const newAttachment: MediaAttachment = {
          id: `ATT-FILE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          type: fileType,
          url: dataUrl,
          name: file.name,
          sizeBytes: file.size,
          uploadedBy: uploaderRole,
          uploadedAt: new Date().toISOString(),
          isLiveCapture: false,
        };

        onChange([...attachments, newAttachment]);
      };

      reader.readAsDataURL(file);
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Remove attachment
  const handleRemoveAttachment = (id: string) => {
    onChange(attachments.filter((a) => a.id !== id));
  };

  // Helper size string
  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-3">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/mp4,video/webm,application/pdf"
        multiple
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* Hidden Native Mobile Camera Input */}
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* Calm Minimal Photo Actions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-2 bg-surface hover:bg-surface-hover text-foreground border border-surface-border rounded-full text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-muted-foreground" />
          <span>{label || t("Add photo", language)}</span>
        </button>

        <button
          type="button"
          onClick={isCameraActive ? stopCamera : () => {
            if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
              nativeCameraInputRef.current?.click();
            } else {
              startCamera();
            }
          }}
          className={`px-4 py-2 rounded-full text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer border ${
            isCameraActive
              ? 'bg-rose-600 border-rose-600 text-white'
              : 'bg-surface hover:bg-surface-hover text-foreground border-surface-border'
          }`}
        >
          <Camera className="w-3.5 h-3.5 text-muted-foreground" />
          <span>{isCameraActive ? t("Close camera", language) : t("Take photo", language)}</span>
        </button>
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Camera Error Message */}
      {cameraError && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-500" />
          <span>{cameraError}</span>
        </div>
      )}

      {/* Live Camera Viewfinder */}
      {isCameraActive && (
        <div className="relative bg-surface border border-surface-border rounded-xl p-3 space-y-3 animate-in zoom-in-95">
          <div className="flex justify-between items-center text-xs font-medium text-foreground">
            <span>{t("Camera", language)}</span>
            <button
              type="button"
              onClick={stopCamera}
              className="text-muted-foreground hover:text-foreground text-xs cursor-pointer"
            >
              {t("Cancel", language)}
            </button>
          </div>

          <div className="relative aspect-video rounded-lg overflow-hidden bg-black flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          </div>

          <canvas ref={canvasRef} className="hidden" />

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={capturePhoto}
              className="btn-primary px-6 py-2 text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{t("Capture", language)}</span>
            </button>
          </div>
        </div>
      )}

      {/* Attachment Previews List */}
      {attachments.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="relative bg-surface border border-surface-border rounded-xl p-2 flex items-center gap-2.5"
            >
              <div className="w-10 h-10 rounded-lg overflow-hidden bg-surface-hover shrink-0 flex items-center justify-center">
                {att.type === 'IMAGE' ? (
                  <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
                ) : att.type === 'VIDEO' ? (
                  <Video className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <FileText className="w-4 h-4 text-muted-foreground" />
                )}
              </div>

              <div className="flex-1 min-w-0 text-xs">
                <div className="font-medium text-foreground truncate text-[11px]" title={att.name}>{att.name}</div>
                <div className="text-[10px] text-muted-foreground font-mono mt-0.5">
                  {formatSize(att.sizeBytes)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleRemoveAttachment(att.id)}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer shrink-0"
                title={t("Remove", language)}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
