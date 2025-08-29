import React, { useState, useRef } from 'react';
import WebcamCapture from './WebcamCapture';
import FaceDetection from './FaceDetection';

const ExamInterface = () => {
  const [examStarted, setExamStarted] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [referenceSet, setReferenceSet] = useState(false);
  
  const webcamRef = useRef(null);

  // Sample questions - replace with your actual exam data
  const questions = [
    {
      id: 1,
      question: "What is the capital of France?",
      options: ["London", "Berlin", "Paris", "Madrid"],
      type: "multiple-choice"
    },
    {
      id: 2,
      question: "Explain the concept of object-oriented programming.",
      type: "text"
    },
    {
      id: 3,
      question: "What is 2 + 2?",
      options: ["3", "4", "5", "6"],
      type: "multiple-choice"
    }
  ];

  const handleReferenceCapture = (success) => {
    setReferenceSet(success);
    if (success) {
      setExamStarted(true);
    }
  };

  const handleAnswerChange = (questionId, answer) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const nextQuestion = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    }
  };

  const prevQuestion = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(currentQuestion - 1);
    }
  };

  const submitExam = () => {
    // Handle exam submission
    console.log('Exam submitted:', answers);
    alert('Exam submitted successfully!');
  };

  const renderQuestion = (question) => {
    switch (question.type) {
      case 'multiple-choice':
        return (
          <div className="question-content">
            <h3>{question.question}</h3>
            <div className="options">
              {question.options.map((option, index) => (
                <label key={index} className="option">
                  <input
                    type="radio"
                    name={`question-${question.id}`}
                    value={option}
                    checked={answers[question.id] === option}
                    onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </div>
        );
      
      case 'text':
        return (
          <div className="question-content">
            <h3>{question.question}</h3>
            <textarea
              className="text-answer"
              value={answers[question.id] || ''}
              onChange={(e) => handleAnswerChange(question.id, e.target.value)}
              placeholder="Enter your answer here..."
              rows={6}
            />
          </div>
        );
      
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow p-6 flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Online Exam Portal</h1>
        <div className="flex gap-6 mt-4 md:mt-0">
          <span className="text-gray-600">Question {currentQuestion + 1} of {questions.length}</span>
          <span className="text-gray-600">Time Remaining: 45:30</span>
        </div>
      </header>

      <div className="flex flex-col md:flex-row gap-8 p-6">
        <div className="flex-1">
          {/* Question Section */}
          <div className="question-section">
            {examStarted ? (
              <>
                <div className="question-card">
                  {renderQuestion(questions[currentQuestion])}
                </div>
                
                <div className="navigation-controls">
                  <button 
                    onClick={prevQuestion} 
                    disabled={currentQuestion === 0}
                    className="nav-btn prev-btn"
                  >
                    Previous
                  </button>
                  
                  {currentQuestion === questions.length - 1 ? (
                    <button 
                      onClick={submitExam}
                      className="nav-btn submit-btn"
                    >
                      Submit Exam
                    </button>
                  ) : (
                    <button 
                      onClick={nextQuestion}
                      className="nav-btn next-btn"
                    >
                      Next
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="exam-setup">
                <h2>Exam Setup</h2>
                <p>Please position yourself in front of the camera and click "Capture Reference Image" to begin.</p>
                <div className="setup-instructions">
                  <ul>
                    <li>Ensure good lighting on your face</li>
                    <li>Keep your face centered in the frame</li>
                    <li>Remove any obstructions (glasses, hat, etc.)</li>
                    <li>Stay still during reference capture</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="w-full md:w-1/3">
          <div className="bg-white rounded-lg shadow p-4">
            <h3 className="text-lg font-semibold mb-4">Camera Monitoring</h3>
            <WebcamCapture 
              ref={webcamRef}
              className="w-full h-90 object-cover rounded"
            />
            <FaceDetection
            examStarted={examStarted}
              isActive={referenceSet}
              onReferenceCapture={handleReferenceCapture}
              webcamRef={webcamRef}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExamInterface;
