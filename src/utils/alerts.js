import Swal from 'sweetalert2';

export const showAlert = {
  faceNotDetected: () => {
    return Swal.fire({
      title: 'Face Not Detected',
      text: 'Please stay visible in the camera',
      icon: 'warning',
      showConfirmButton: false,
      timer: 3000,
      toast: true,
      position: 'top-end',
      background: '#fff3cd',
      customClass: {
        popup: 'face-detection-alert'
      }
    });
  },

  identityMismatch: () => {
    return Swal.fire({
      title: 'Identity Mismatch Detected',
      text: 'Please ensure you are the registered student',
      icon: 'error',
      showConfirmButton: false,
      timer: 4000,
      toast: true,
      position: 'top-end',
      background: '#f8d7da',
      customClass: {
        popup: 'identity-mismatch-alert'
      }
    });
  },

  outOfFrame: () => {
    return Swal.fire({
      title: 'Please Stay in Frame',
      text: 'Keep your face centered in the camera view',
      icon: 'info',
      showConfirmButton: false,
      timer: 3000,
      toast: true,
      position: 'top-end',
      background: '#d1ecf1',
      customClass: {
        popup: 'out-of-frame-alert'
      }
    });
  },

  examStarted: () => {
    return Swal.fire({
      title: 'Exam Started',
      text: 'Face detection is now active. Good luck!',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false
    });
  }
};
