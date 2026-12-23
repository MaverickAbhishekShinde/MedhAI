export function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionConstructor());
}

export function mapSpeechError(errorCode) {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return {
        code: 'MIC_DENIED',
        message: 'Microphone access was denied. Allow mic permission in your browser settings to speak, or keep typing your answer.',
      };
    case 'audio-capture':
      return {
        code: 'NO_MIC',
        message: 'No microphone was detected. Check your audio input device or type your answer instead.',
      };
    case 'network':
      return {
        code: 'SPEECH_NETWORK',
        message: 'Speech recognition lost its connection. Your transcript is safe—you can retry or continue typing.',
      };
    case 'no-speech':
      return {
        code: 'NO_SPEECH',
        message: 'No speech detected. Click Speak to try again, or type your answer.',
      };
    default:
      return {
        code: 'SPEECH_ERROR',
        message: 'Voice input stopped unexpectedly. Your transcript is safe—you can click Speak again or keep typing.',
      };
  }
}

export function createSpeechSession({ lang, onTranscript, onError, onEnd }) {
  const SpeechRecognition = getSpeechRecognitionConstructor();
  if (!SpeechRecognition) {
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = lang || (typeof navigator !== 'undefined' && navigator.language?.startsWith('en') ? navigator.language : 'en-US');

  let finalText = '';
  let stoppedIntentionally = false;

  recognition.onresult = (event) => {
    let interimText = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const chunk = event.results[i][0]?.transcript || '';
      if (event.results[i].isFinal) {
        finalText += (finalText && !finalText.endsWith(' ') ? ' ' : '') + chunk.trim();
      } else {
        interimText += chunk;
      }
    }
    onTranscript?.({
      finalText: finalText.trim(),
      interimText: interimText.trim(),
    });
  };

  recognition.onerror = (event) => {
    if (event.error === 'aborted' && stoppedIntentionally) return;
    const mapped = mapSpeechError(event.error);
    onError?.(mapped);
  };

  recognition.onend = () => {
    onEnd?.({ stoppedIntentionally });
  };

  return {
    start() {
      stoppedIntentionally = false;
      finalText = '';
      recognition.start();
    },
    stop() {
      stoppedIntentionally = true;
      try {
        recognition.stop();
      } catch {
        // Ignore if already stopped
      }
    },
    abort() {
      stoppedIntentionally = true;
      try {
        recognition.abort();
      } catch {
        // Ignore
      }
    },
  };
}
