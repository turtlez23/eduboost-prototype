import { useState } from 'react';
import { BookOpen, Loader2, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

interface AITestResponse {
  title: string;
  test_content: string;
  answers: Record<string, string>;
}

type AppState =
  | { phase: 'input' }
  | { phase: 'loading' }
  | {
      phase: 'testing';
      testData: AITestResponse;
      userAnswers: Record<string, string>;
    }
  | {
      phase: 'results';
      testData: AITestResponse;
      userAnswers: Record<string, string>;
      score: number;
      totalQuestions: number;
      savedToDb: boolean;
      saveError?: string | null;
    };

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

function App() {
  const [state, setState] = useState<AppState>({ phase: 'input' });
  const [inputText, setInputText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const CHAR_LIMIT = 5000;

  const generateTest = async () => {
    if (!inputText.trim()) {
      setError('Proszę wpisać tekst');
      return;
    }

    setError(null);
    setState({ phase: 'loading' });

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${import.meta.env.VITE_OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: `Jesteś ekspertem w tworzeniu testów edukacyjnych typu Cloze (uzupełnij lukę).

ZADANIE: Przeanalizuj podany tekst i wygeneruj test z lukami.

ZASADY:
1. Wybierz 8-12 kluczowych słów/fraz do usunięcia
2. Usuń głównie rzeczowniki, czasowniki i terminy kluczowe
3. Zachowaj trudność średnią (nie usuwaj spójników/przyimków)
4. Luki oznaczaj jako [BLANK_X] gdzie X to numer (od 0)

WYMAGANY FORMAT ODPOWIEDZI (JSON):
{
  "title": "Automatycznie wygenerowany tytuł (maks. 60 znaków)",
  "test_content": "Tekst z lukami oznaczonymi jako [BLANK_0], [BLANK_1], etc.",
  "answers": {
    "0": "poprawna odpowiedź dla BLANK_0",
    "1": "poprawna odpowiedź dla BLANK_1"
  }
}

WAŻNE: Odpowiedz TYLKO poprawnym JSON, bez dodatkowych komentarzy.`,
            },
            {
              role: 'user',
              content: `Utwórz test z tego tekstu:\n\n${inputText}`,
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error('Błąd API OpenRouter');
      }

      const data = await response.json();
      const content = data.choices[0]?.message?.content;

      if (!content) {
        throw new Error('Brak zawartości w odpowiedzi');
      }

      const testData: AITestResponse = JSON.parse(content);

      const totalQuestions = Object.keys(testData.answers).length;
      const userAnswers: Record<string, string> = {};
      for (let i = 0; i < totalQuestions; i++) {
        userAnswers[i.toString()] = '';
      }

      setState({
        phase: 'testing',
        testData,
        userAnswers,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Nie udało się wygenerować testu. Spróbuj ponownie.'
      );
      setState({ phase: 'input' });
    }
  };

  const handleAnswerChange = (blankId: string, value: string) => {
    if (state.phase === 'testing') {
      setState({
        ...state,
        userAnswers: {
          ...state.userAnswers,
          [blankId]: value,
        },
      });
    }
  };

  const submitTest = () => {
    if (state.phase !== 'testing') return;

    const { testData, userAnswers } = state;
    let score = 0;
    const totalQuestions = Object.keys(testData.answers).length;

    for (let i = 0; i < totalQuestions; i++) {
      const userAnswer = userAnswers[i.toString()]?.toLowerCase().trim() || '';
      const correctAnswer = testData.answers[i.toString()]?.toLowerCase().trim() || '';

      if (userAnswer === correctAnswer) {
        score++;
      }
    }

    setState({
      phase: 'results',
      testData,
      userAnswers,
      score,
      totalQuestions,
      savedToDb: false,
      saveError: null,
    });

    saveResultToDb(testData.title, score, totalQuestions);
  };

  const saveResultToDb = async (title: string, score: number, total: number) => {
    try {
      const { error } = await supabase.from('test_results').insert({
        test_title: title,
        score,
        total_questions: total,
      });

      if (error) {
        console.error('Błąd zapisu wyniku:', error);
        setState((prev) => {
          if (prev.phase === 'results') {
            return { ...prev, savedToDb: false, saveError: 'Nie udało się zapisać wyniku do bazy danych.' };
          }
          return prev;
        });
        return;
      }

      setState((prev) => {
        if (prev.phase === 'results') {
          return { ...prev, savedToDb: true, saveError: null };
        }
        return prev;
      });
    } catch (err) {
      console.error('Błąd zapisu wyniku:', err);
      setState((prev) => {
        if (prev.phase === 'results') {
          return { ...prev, savedToDb: false, saveError: 'Nie udało się zapisać wyniku do bazy danych.' };
        }
        return prev;
      });
    }
  };

  const allAnswersFilled =
    state.phase === 'testing' &&
    Object.values(state.userAnswers).every((answer) => answer.trim() !== '');

  const tryAgain = () => {
    if (state.phase === 'results') {
      const { testData } = state;
      const totalQuestions = Object.keys(testData.answers).length;
      const userAnswers: Record<string, string> = {};
      for (let i = 0; i < totalQuestions; i++) {
        userAnswers[i.toString()] = '';
      }

      setState({
        phase: 'testing',
        testData,
        userAnswers,
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="flex items-center gap-3 mb-12">
          <BookOpen className="w-8 h-8 text-blue-400" />
          <h1 className="text-4xl font-bold text-white">EduBoost</h1>
        </div>

        {state.phase === 'input' && (
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">
              Wygeneruj Test - Uzupełnij Lukę
            </h2>

            <div className="mb-6">
              <textarea
                value={inputText}
                onChange={(e) => {
                  const text = e.target.value.slice(0, CHAR_LIMIT);
                  setInputText(text);
                  setError(null);
                }}
                placeholder="Wklej tekst swoich notatek tutaj... (maksymalnie 5000 znaków)"
                className="w-full h-48 p-4 border-2 border-slate-200 rounded-lg focus:border-blue-500 focus:outline-none resize-none"
              />
              <div className="text-right text-sm text-slate-600 mt-2">
                {inputText.length}/{CHAR_LIMIT}
              </div>
            </div>

            {error && <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">{error}</div>}

            <button
              onClick={generateTest}
              disabled={!inputText.trim() || inputText.length > CHAR_LIMIT}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold py-3 rounded-lg transition"
            >
              Generuj Test
            </button>
          </div>
        )}

        {state.phase === 'loading' && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="w-12 h-12 text-blue-400 animate-spin mb-4" />
            <p className="text-white text-lg">Generowanie testu...</p>
          </div>
        )}

        {state.phase === 'testing' && (
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">{state.testData.title}</h2>

            <div className="prose prose-sm max-w-none mb-8">
              {state.testData.test_content.split(/(\[BLANK_\d+\])/).map((part, idx) => {
                const match = part.match(/\[BLANK_(\d+)\]/);
                if (match) {
                  const blankId = match[1];
                  return (
                    <input
                      key={`blank-${blankId}`}
                      type="text"
                      value={state.userAnswers[blankId] || ''}
                      onChange={(e) => handleAnswerChange(blankId, e.target.value)}
                      placeholder="..."
                      className="inline-block mx-2 px-3 py-2 border-2 border-blue-400 rounded focus:border-blue-600 focus:outline-none min-w-24"
                    />
                  );
                }
                return <span key={idx}>{part}</span>;
              })}
            </div>

            <button
              onClick={submitTest}
              disabled={!allAnswersFilled}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-slate-300 text-white font-semibold py-3 rounded-lg transition"
            >
              Zatwierdź
            </button>
          </div>
        )}

        {state.phase === 'results' && (
          <div className="bg-white rounded-lg shadow-lg p-8">
            <div className="mb-8">
              <div className="text-5xl font-bold text-center text-blue-600 mb-2">
                {state.score}/{state.totalQuestions}
              </div>
              <div className="text-center text-slate-600">
                {Math.round((state.score / state.totalQuestions) * 100)}% poprawnie
              </div>
              {state.savedToDb && (
                <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-center">
                  Wynik zapisany do bazy danych
                </div>
              )}
              {state.saveError && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-center">
                  {state.saveError}
                </div>
              )}
            </div>

            <div className="space-y-4 mb-8">
              {state.testData.test_content.split(/(\[BLANK_\d+\])/).map((part, idx) => {
                const match = part.match(/\[BLANK_(\d+)\]/);
                if (match) {
                  const blankId = match[1];
                  const userAnswer = state.userAnswers[blankId] || '';
                  const correctAnswer = state.testData.answers[blankId];
                  const isCorrect =
                    userAnswer.toLowerCase().trim() === correctAnswer.toLowerCase().trim();

                  return (
                    <div key={`result-${blankId}`} className="p-4 rounded-lg border-2">
                      <div className="flex items-start gap-3">
                        {isCorrect ? (
                          <CheckCircle2 className="w-6 h-6 text-green-600 flex-shrink-0 mt-1" />
                        ) : (
                          <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-1" />
                        )}
                        <div className="flex-1">
                          <div className={isCorrect ? 'text-green-600 font-semibold' : 'text-red-600'}>
                            Twoja odpowiedź: "{userAnswer}"
                          </div>
                          {!isCorrect && (
                            <div className="text-green-600 font-semibold mt-1">
                              Poprawna odpowiedź: "{correctAnswer}"
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              })}
            </div>

            <button
              onClick={tryAgain}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              Spróbuj ponownie
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
