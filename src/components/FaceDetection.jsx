import React, { useEffect, useRef, useState } from 'react';
import faceService from '../services/faceService';
import { showAlert } from '../utils/alerts';

const FaceDetection = ({ isActive, onReferenceCapture, webcamRef,examStarted }) => {
  const [status, setStatus] = useState('initializing');
  const [faceStats, setFaceStats] = useState({
    detected: false,
    inFrame: false,
    identityMatch: false,
    confidence: 0
  });
  
  const detectionIntervalRef = useRef(null);
  const noFaceTimeoutRef = useRef(null);
  const outOfFrameTimeoutRef = useRef(null);
  const identityMismatchTimeoutRef = useRef(null);
  
  // Alert state management
  const [alertStates, setAlertStates] = useState({
    noFace: false,
    outOfFrame: false,
    identityMismatch: false
  });

  // Add detection quality tracking
  const [detectionQuality, setDetectionQuality] = useState({
    totalFrames: 0,
    successfulFrames: 0,
    averageConfidence: 0
  });

  useEffect(() => {
    initializeFaceDetection();
    return cleanup;
  }, []);

  useEffect(() => {
    if (isActive) {
      startDetection();
    } else {
      stopDetection();
    }
  }, [isActive]);

  const initializeFaceDetection = async () => {
    try {
      setStatus('loading');
      await faceService.loadModels();
      setStatus('ready');
    } catch (error) {
      console.error('Failed to initialize face detection:', error);
      setStatus('error');
    }
  };

  const captureReference = async () => {
    if (!webcamRef?.current) return;
    
    try {
      const video = webcamRef.current.getVideo();
      const canvas = webcamRef.current.getCanvas();
      
      // Enhanced readiness check
      if (!video || video.readyState < 2 || video.paused || !video.videoWidth) {
        throw new Error('Video not ready for capture. Please wait for camera to fully load.');
      }
      
      faceService.setVideoElement(video);
      faceService.setCanvas(canvas);
      
      // Show capturing status
      setStatus('capturing');
      
      const result = await faceService.captureReferenceImage();
      
      if (result.success) {
        setStatus('reference-captured');
        onReferenceCapture?.(true);
        showAlert.examStarted();
        console.log(`Reference captured successfully with ${result.samples} samples`);
        return true;
      }
    } catch (error) {
      console.error('Error capturing reference:', error);
      alert(`Reference Capture Failed:\n${error.message}\n\nTips:\n• Ensure good lighting\n• Keep face centered\n• Stay still during capture`);
      onReferenceCapture?.(false);
      setStatus('ready');
      return false;
    }
  };

  const startDetection = () => {
    if (detectionIntervalRef.current) return;
    
    console.log('Starting enhanced face detection monitoring...');
    
    // Reset quality tracking
    setDetectionQuality({ totalFrames: 0, successfulFrames: 0, averageConfidence: 0 });
    
    detectionIntervalRef.current = setInterval(async () => {
      try {
        const detection = await faceService.detectFace();
        handleDetectionResult(detection);
        updateQualityMetrics(detection);
      } catch (error) {
        console.error('Detection error:', error);
      }
    }, 150); // Slightly faster for better responsiveness
  };

  const stopDetection = () => {
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    
    // Clear all timeouts
    clearTimeout(noFaceTimeoutRef.current);
    clearTimeout(outOfFrameTimeoutRef.current);
    clearTimeout(identityMismatchTimeoutRef.current);
    
    // Reset alert states
    setAlertStates({
      noFace: false,
      outOfFrame: false,
      identityMismatch: false
    });
  };

  const updateQualityMetrics = (detection) => {
    setDetectionQuality(prev => {
      const newTotal = prev.totalFrames + 1;
      const newSuccessful = detection.faceDetected ? prev.successfulFrames + 1 : prev.successfulFrames;
      const newAvgConfidence = detection.confidence ? 
        (prev.averageConfidence * prev.totalFrames + detection.confidence * 100) / newTotal : 
        prev.averageConfidence;

      return {
        totalFrames: newTotal,
        successfulFrames: newSuccessful,
        averageConfidence: newAvgConfidence
      };
    });
  };

  const handleDetectionResult = (detection) => {
    if (detection.error) {
      console.error('Detection result error:', detection.error);
      return;
    }

    const newStats = {
      detected: detection.faceDetected,
      inFrame: detection.inFrame || false,
      identityMatch: detection.identityMatch !== false,
      confidence: detection.confidence || 0
    };

    setFaceStats(newStats);
    faceService.drawDetections(detection);

    // Enhanced alert handling with stability check
    const stability = faceService.getStability();
    handleAlertsWithStability(detection, stability);
  };

  const handleAlertsWithStability = (detection, stability) => {
    // Handle no face detection (2 second delay)
    if (!detection.faceDetected) {
      if (!noFaceTimeoutRef.current && !alertStates.noFace) {
        noFaceTimeoutRef.current = setTimeout(() => {
          if (!stability.faceDetected) { // Only alert if consistently no face
            setAlertStates(prev => ({ ...prev, noFace: true }));
            showAlert.faceNotDetected();
          }
        }, 2000);
      }
    } else {
      // Clear no face timeout and alert
      if (noFaceTimeoutRef.current) {
        clearTimeout(noFaceTimeoutRef.current);
        noFaceTimeoutRef.current = null;
      }
      if (alertStates.noFace) {
        setAlertStates(prev => ({ ...prev, noFace: false }));
      }
    }

    // Handle identity mismatch with stability check
    if (detection.faceDetected && detection.identityMatch === false) {
      if (!identityMismatchTimeoutRef.current && !alertStates.identityMismatch) {
        identityMismatchTimeoutRef.current = setTimeout(() => {
          if (!stability.identityMatch) { // Only alert if consistently mismatched
            setAlertStates(prev => ({ ...prev, identityMismatch: true }));
            showAlert.identityMismatch();
          }
          identityMismatchTimeoutRef.current = null;
        }, 1000); // Reduced delay for security
      }
    }

    // Handle out of frame (1 second delay)
    if (detection.faceDetected && !detection.inFrame) {
      if (!outOfFrameTimeoutRef.current && !alertStates.outOfFrame) {
        outOfFrameTimeoutRef.current = setTimeout(() => {
          setAlertStates(prev => ({ ...prev, outOfFrame: true }));
          showAlert.outOfFrame();
        }, 1000);
      }
    } else {
      // Clear out of frame timeout and alert
      if (outOfFrameTimeoutRef.current) {
        clearTimeout(outOfFrameTimeoutRef.current);
        outOfFrameTimeoutRef.current = null;
      }
      if (alertStates.outOfFrame) {
        setAlertStates(prev => ({ ...prev, outOfFrame: false }));
      }
    }
  };

  const cleanup = () => {
    stopDetection();
  };

  const getStatusColor = (isActive) => {
    return isActive ? '#28a745' : '#dc3545';
  };

  const getQualityColor = (percentage) => {
    if (percentage >= 90) return '#28a745';
    if (percentage >= 70) return '#ffc107';
    return '#dc3545';
  };

  return (
    <div className="mt-4">
      {/* Detection indicators */}
      {examStarted && (
        <div className="flex flex-col gap-2 mb-4">
          <div className={`flex items-center gap-3 p-3 rounded-lg text-sm font-medium border-2 transition-all ${faceStats.detected ? 'bg-green-100 border-green-300 text-green-700' : 'bg-red-100 border-red-300 text-red-700'}`}> 
            <span className={`w-3 h-3 rounded-full flex-shrink-0 ${faceStats.detected ? 'bg-green-500 shadow-green-300' : 'bg-red-500 shadow-red-300'}`}></span>
            Face Detected
          </div>
          <div className={`flex items-center gap-3 p-3 rounded-lg text-sm font-medium border-2 transition-all ${faceStats.inFrame ? 'bg-green-100 border-green-300 text-green-700' : 'bg-red-100 border-red-300 text-red-700'}`}> 
            <span className={`w-3 h-3 rounded-full flex-shrink-0 ${faceStats.inFrame ? 'bg-green-500 shadow-green-300' : 'bg-red-500 shadow-red-300'}`}></span>
            In Frame
          </div>
          <div className={`flex items-center gap-3 p-3 rounded-lg text-sm font-medium border-2 transition-all ${faceStats.identityMatch ? 'bg-green-100 border-green-300 text-green-700' : 'bg-red-100 border-red-300 text-red-700'}`}> 
            <span className={`w-3 h-3 rounded-full flex-shrink-0 ${faceStats.identityMatch ? 'bg-green-500 shadow-green-300' : 'bg-red-500 shadow-red-300'}`}></span>
            Identity Match ({(faceStats.confidence * 100).toFixed(0)}%)
          </div>
        </div>
       )} 

      {/* Enhanced quality metrics */}
      {isActive && detectionQuality.totalFrames > 0 && (
        <div className="flex flex-col gap-2 mb-2">
          <div className="flex justify-between items-center text-sm">
            <span>Success Rate:</span>
            <span style={{ color: getQualityColor((detectionQuality.successfulFrames / detectionQuality.totalFrames) * 100) }}>
              {((detectionQuality.successfulFrames / detectionQuality.totalFrames) * 100).toFixed(1)}%
            </span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span>Avg Confidence:</span>
            <span style={{ color: getQualityColor(detectionQuality.averageConfidence) }}>
              {detectionQuality.averageConfidence.toFixed(1)}%
            </span>
          </div>
        </div>
      )}

      <div className="text-xs text-gray-500 mb-2">
        <small>
          Status: {status} | 
          Active: {isActive ? 'Yes' : 'No'} | 
          Confidence: {(faceStats.confidence * 100).toFixed(1)}%
        </small>
      </div>

      {status === 'ready' && !isActive && (
        <button 
          className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-base transition-all shadow-md"
          onClick={captureReference}
        >
          📷 Capture Enhanced Reference
        </button>
      )}

      {status === 'capturing' && (
        <div className="text-center py-2 text-blue-600 font-semibold animate-pulse">
          📸 Capturing reference samples...
        </div>
      )}
    </div>
  );
};

export default FaceDetection;
