import * as faceapi from 'face-api.js';

class FaceDetectionService {
  constructor() {
    this.isModelLoaded = false;
    this.referenceDescriptor = null;
    this.canvas = null;
    this.video = null;
    // Add these for better accuracy
    this.referenceDescriptors = []; // Store multiple reference samples
    this.detectionHistory = [];
  }

  async loadModels() {
    if (this.isModelLoaded) return;
    
    try {
      await faceapi.nets.tinyFaceDetector.loadFromUri('/models');
      await faceapi.nets.faceLandmark68Net.loadFromUri('/models');
      await faceapi.nets.faceRecognitionNet.loadFromUri('/models');
      this.isModelLoaded = true;
      console.log('Face-api models loaded successfully');
    } catch (error) {
      console.error('Error loading face-api models:', error);
      throw new Error('Failed to load face detection models');
    }
  }

  setVideoElement(video) {
    this.video = video;
  }

  setCanvas(canvas) {
    this.canvas = canvas;
  }

  async captureReferenceImage() {
    if (!this.video || !this.isModelLoaded) {
      throw new Error('Video element or models not ready');
    }

    // Capture multiple reference samples for better accuracy
    console.log('Capturing reference samples...');
    const samples = [];
    
    for (let i = 0; i < 3; i++) {
      await new Promise(resolve => setTimeout(resolve, 300)); // Wait between captures
      
      const detection = await faceapi
        .detectSingleFace(this.video, new faceapi.TinyFaceDetectorOptions({
          inputSize: 416,
          scoreThreshold: 0.5
        }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (detection && detection.descriptor) {
        samples.push(detection);
      }
    }

    if (samples.length < 2) {
      throw new Error('Could not capture enough reference samples. Please ensure good lighting.');
    }

    // Store all samples and use the best one as primary
    this.referenceDescriptors = samples.map(s => s.descriptor);
    this.referenceDescriptor = samples[0].descriptor;

    console.log(`Reference captured with ${samples.length} samples`);

    return {
      success: true,
      faceBox: samples[0].detection.box,
      landmarks: samples[0].landmarks,
      samples: samples.length
    };
  }

  async detectFace() {
    if (!this.video || !this.isModelLoaded) {
      return { error: 'Service not ready' };
    }

    const detection = await faceapi
      .detectSingleFace(this.video, new faceapi.TinyFaceDetectorOptions({
        inputSize: 416, // Increased for better accuracy
        scoreThreshold: 0.5
      }))
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      return { 
        faceDetected: false,
        message: 'No face detected',
        inFrame: false,
        identityMatch: false
      };
    }

    const result = {
      faceDetected: true,
      faceBox: detection.detection.box,
      landmarks: detection.landmarks,
      inFrame: this.isFaceInFrame(detection.detection.box),
      identityMatch: true,
      confidence: 0
    };

    // Enhanced identity matching with multiple references
    if (this.referenceDescriptors.length > 0) {
      const distances = this.referenceDescriptors.map(ref => 
        faceapi.euclideanDistance(ref, detection.descriptor)
      );
      
      const minDistance = Math.min(...distances);
      const threshold = 0.5; // Adjusted threshold
      
      result.identityMatch = minDistance < threshold;
      result.confidence = Math.max(0, 1 - minDistance);
      result.distance = minDistance;

      console.log(`Identity check: distance=${minDistance.toFixed(3)}, match=${result.identityMatch}`);
    }

    // Track detection history for stability
    this.detectionHistory.push(result);
    if (this.detectionHistory.length > 5) {
      this.detectionHistory.shift();
    }

    return result;
  }

  isFaceInFrame(faceBox) {
    if (!this.video || !faceBox) return false;

    // Use actual video dimensions instead of getBoundingClientRect
    const videoWidth = this.video.videoWidth || 640;
    const videoHeight = this.video.videoHeight || 480;
    
    // More generous margins - 20% from edges
    const marginX = videoWidth * 0.2;
    const marginY = videoHeight * 0.2;
    
    // Check face center position instead of corners
    const faceCenterX = faceBox.x + (faceBox.width / 2);
    const faceCenterY = faceBox.y + (faceBox.height / 2);
    
    const inFrame = faceCenterX > marginX && 
                   faceCenterX < (videoWidth - marginX) &&
                   faceCenterY > marginY && 
                   faceCenterY < (videoHeight - marginY);

    if (!inFrame) {
      console.log('Out of frame:', {
        faceCenter: `${faceCenterX.toFixed(0)}, ${faceCenterY.toFixed(0)}`,
        videoSize: `${videoWidth}x${videoHeight}`,
        margins: `${marginX.toFixed(0)}, ${marginY.toFixed(0)}`
      });
    }
    return inFrame;
  }

  drawDetections(detections) {
    if (!this.canvas || !detections || !detections.faceBox) return;
    
    const ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    // Calculate scale factor between video and canvas
    const scaleX = this.canvas.width / (this.video.videoWidth || this.canvas.width);
    const scaleY = this.canvas.height / (this.video.videoHeight || this.canvas.height);
    
    // Scale face box coordinates
    const scaledBox = {
      x: detections.faceBox.x * scaleX,
      y: detections.faceBox.y * scaleY,
      width: detections.faceBox.width * scaleX,
      height: detections.faceBox.height * scaleY
    };
    
    // Enhanced color coding
    let color = '#00ff00'; // Green for all good
    if (!detections.faceDetected) {
      color = '#ff0000'; // Red for no face
    } else if (!detections.identityMatch) {
      color = '#ff3300'; // Bright red for identity mismatch
    } else if (!detections.inFrame) {
      color = '#ffaa00'; // Orange for out of frame
    }
    
    // Draw face box
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(scaledBox.x, scaledBox.y, scaledBox.width, scaledBox.height);
    
    // Draw status text
    ctx.fillStyle = color;
    ctx.font = 'bold 16px Arial';
    const statusText = !detections.faceDetected ? 'No Face' :
                      !detections.identityMatch ? 'Identity Mismatch' :
                      !detections.inFrame ? 'Center Face' : 'Verified';
    
    ctx.fillText(statusText, scaledBox.x, scaledBox.y - 10);
    
    // Draw confidence
    if (detections.confidence) {
      ctx.font = '14px Arial';
      ctx.fillText(
        `${(detections.confidence * 100).toFixed(0)}%`, 
        scaledBox.x, 
        scaledBox.y + scaledBox.height + 20
      );
    }
  }

  // Helper method to get recent detection stability
  getStability() {
    if (this.detectionHistory.length < 3) return { stable: false };
    
    const recent = this.detectionHistory.slice(-3);
    const faceDetected = recent.every(d => d.faceDetected);
    const inFrame = recent.every(d => d.inFrame);
    const identityMatch = recent.every(d => d.identityMatch);
    
    return {
      stable: faceDetected && inFrame && identityMatch,
      faceDetected,
      inFrame,
      identityMatch
    };
  }
}

export default new FaceDetectionService();
