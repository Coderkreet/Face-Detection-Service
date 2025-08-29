import React, { useRef, useEffect, forwardRef, useImperativeHandle, useState } from 'react';

const WebcamCapture = forwardRef(({ onVideoReady, className }, ref) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);

  useImperativeHandle(ref, () => ({
    getVideo: () => videoRef.current,
    getCanvas: () => canvasRef.current,
    stopStream: () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    }
  }));

  useEffect(() => {
    startWebcam();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const startWebcam = async () => {
    try {
      setIsLoading(true);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640, min: 480 },
          height: { ideal: 480, min: 360 },
          facingMode: 'user',
          frameRate: { ideal: 30, min: 15 }
        },
        audio: false
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;

        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play().then(() => {
            setTimeout(() => {
              if (canvasRef.current) {
                canvasRef.current.width = videoRef.current.videoWidth;
                canvasRef.current.height = videoRef.current.videoHeight;
                canvasRef.current.style.width = videoRef.current.clientWidth + 'px';
                canvasRef.current.style.height = videoRef.current.clientHeight + 'px';
              }

              setIsLoading(false);

              if (onVideoReady) {
                onVideoReady(videoRef.current, canvasRef.current);
              }
            }, 500);
          });
        };
      }
    } catch (error) {
      console.error('Error accessing webcam:', error);
      setIsLoading(false);
      alert('Failed to access camera. Please ensure camera permissions are granted.');
    }
  };

  return (
    <div className={`relative rounded-lg overflow-hidden bg-black ${className}`}>
      <div className="relative w-full h-72">
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black bg-opacity-80 text-white z-10">
            <div className="w-10 h-10 border-4 border-white border-t-transparent rounded-full animate-spin mb-3"></div>
            <div className="text-lg font-semibold">Loading camera...</div>
          </div>
        )}
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover"
          style={{ display: isLoading ? 'none' : 'block' }}
        />
        <canvas
          ref={canvasRef}
          className="absolute top-0 left-0 w-full h-full pointer-events-none"
          style={{ display: isLoading ? 'none' : 'block' }}
        />
      </div>
      <div className="flex items-center justify-center gap-2 p-3 bg-green-100 text-green-600 text-sm font-semibold">
        <div className={`w-2 h-2 rounded-full ${!isLoading ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
        <span>{isLoading ? 'Initializing Camera...' : 'Camera Active'}</span>
      </div>
    </div>
  );
});

export default WebcamCapture;
