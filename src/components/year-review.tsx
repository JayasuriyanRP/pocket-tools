import { useEffect, useRef, useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { reviewPrompt } from '../achievements.ts';
import type { ReviewRequest, ReviewResponse } from '../types/personal.ts';
import { useAppData } from '../app-data-context.tsx';
import { download } from '../utils.ts';

export function YearReview({ year }: { year: string }) {
  const { data, blocked } = useAppData();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [report, setReport] = useState<{
    source: string;
    review: string;
    sampled: number;
    total: number;
  } | null>(null);
  const worker = useRef<Worker | null>(null);
  useEffect(() => {
    if (worker.current) {
      worker.current.terminate();
      worker.current = null;
      setError(
        'Data or year changed. The previous AI run was cancelled to avoid a stale review.',
      );
    }
    setBusy(false);
    setStatus('');
    setReport(null);
  }, [data.planner, data.achievements, year]);
  useEffect(() => () => worker.current?.terminate(), []);
  function cancel() {
    worker.current?.terminate();
    worker.current = null;
    setBusy(false);
    setStatus('');
    setError('Local AI review cancelled. Your saved data is unchanged.');
  }
  function generate() {
    setReport(null);
    try {
      const facts = reviewPrompt(
        year,
        data.achievements,
        JSON.stringify(data.planner),
      );
      const next = new Worker(new URL('../review.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.current = next;
      setBusy(true);
      setError('');
      setStatus('Loading local AI (~388 MB model plus runtime on first use).');
      const finish = () => {
        next.terminate();
        worker.current = null;
        setBusy(false);
        setStatus('');
      };
      next.onerror = (event) => {
        if (worker.current !== next) return;
        setError(event.message || 'The local AI worker failed.');
        finish();
      };
      next.onmessage = ({ data: message }: MessageEvent<ReviewResponse>) => {
        if (worker.current !== next) return;
        if (message.type === 'progress') setStatus(message.status);
        else if (message.type === 'error') {
          setError(`Local AI failed: ${message.message}`);
          finish();
        } else {
          setReport({
            source: facts.source,
            review: message.text,
            sampled: facts.sampled,
            total: facts.total,
          });
          finish();
        }
      };
      next.postMessage({
        prompt: facts.prompt,
        runtimeURL: new URL('onnx/', document.baseURI).href,
      } satisfies ReviewRequest);
    } catch (failure) {
      worker.current?.terminate();
      worker.current = null;
      setBusy(false);
      setStatus('');
      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not start local AI.',
      );
    }
  }
  return (
    <section className="day-card achievement-review">
      <h2>
        <Sparkles size={18} /> Year-end reflection · local AI
      </h2>
      <p className="day-card-description">
        Generate a draft from your achievements and My Day task counts. The
        first use downloads a ~388 MB model plus runtime. It runs on your CPU
        and may take several minutes. No data is uploaded.
      </p>
      <p className="day-card-description">
        This small model can be inaccurate. Check its draft against the source
        facts. It uses up to 12 achievement examples; the report includes every
        recorded achievement.{' '}
        <a
          href="https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct"
          target="_blank"
          rel="noreferrer"
        >
          Model &amp; Apache-2.0 license
        </a>
        .
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {busy ? (
        <>
          <p role="status" className="status">
            {status}
          </p>
          <button className="secondary-button" onClick={cancel}>
            Cancel local AI
          </button>
        </>
      ) : (
        <button
          className="primary-button"
          disabled={blocked}
          onClick={generate}
        >
          <Sparkles size={16} /> Generate {year} review
        </button>
      )}
      {report && (
        <div className="achievement-report">
          <h3>AI draft — check before sharing</h3>
          <p className="review-text">{report.review}</p>
          <small>
            AI input included {report.sampled} of {report.total} achievement
            examples plus your exact task counts.
          </small>
          <details>
            <summary>Source facts and all recorded achievements</summary>
            <pre>{report.source}</pre>
          </details>
          <button
            className="secondary-button"
            onClick={() =>
              download(
                new Blob(
                  [
                    `${report.source}\n\n## Local AI draft (verify against the facts)\n\n${report.review}\n`,
                  ],
                  { type: 'text/markdown' },
                ),
                `my-${year}-progress.md`,
              )
            }
          >
            <Download size={16} /> Download year-end report
          </button>
        </div>
      )}
    </section>
  );
}
