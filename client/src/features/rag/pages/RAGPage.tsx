import { date } from '@/lib/data';
import { useState, useEffect, useRef } from 'react';
import Markdown from 'react-markdown';
import { Copy, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import type { IRAGDocument, IRAGQuery } from 'shared';
import { useData, useAction } from '@/lib/data';
import { Failure, AIPending, State, AINotice } from '@/components/ui/Controls';
import { Remove, Upload } from '@/features/resume/Upload';
export default function RAGPage() {
  const docs = useData<IRAGDocument[]>('/rag/documents');
  const history = useData<IRAGQuery[]>('/rag/history');
  const upload = useAction();
  const [question, set] = useState('');
  const ask = useAction(() => set(''));
  const feed = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [history.data, ask.isPending]);
  const send = () => ask.mutate({ url: '/rag/ask', body: { question } });
  return (
    <div className="chat">
      <section className="card stack">
        <h2>Conversation history</h2>
        <div ref={feed} className="feed" aria-live="polite">
          <State query={history} />
          {history.data?.length === 0 && (
            <div className="empty">
              <h3>What would you like to work on?</h3>
              <p>
                Ask a career question or add reference documents to get answers based on their
                contents.
              </p>
            </div>
          )}
          {history.data
            ?.slice()
            .reverse()
            .map((m, i) => (
              <article key={i} className="stack">
                <small>You · {date(m.createdAt)}</small>
                <strong>{m.question}</strong>
                <div className="row">
                  <h3>CareerAI</h3>
                  <button
                    className="icon"
                    aria-label="Copy response"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(m.answer);
                        toast.success('Copied');
                      } catch {
                        toast.error('Clipboard unavailable');
                      }
                    }}
                  >
                    <Copy />
                  </button>
                </div>
                <div className="markdown">
                  <Markdown
                    skipHtml
                    disallowedElements={['img']}
                    components={{
                      a: ({ href, children }) =>
                        /^https:\/\//.test(href || '') ? (
                          <a href={href} target="_blank" rel="noreferrer">
                            {children}
                          </a>
                        ) : (
                          <span>{children}</span>
                        ),
                    }}
                  >
                    {m.answer}
                  </Markdown>
                </div>
                {m.sources.map((s, j) => (
                  <details key={j}>
                    <summary>
                      [{s.citation ?? j + 1}] {s.documentTitle}
                    </summary>
                    <p>{s.chunkText}</p>
                  </details>
                ))}
              </article>
            ))}
          {ask.isPending && <p role="status">Preparing a response…</p>}
        </div>
        <Failure error={ask.error} retry={send} />
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <label>
            Message
            <textarea
              rows={3}
              required
              minLength={5}
              maxLength={3000}
              value={question}
              disabled={ask.isPending}
              onChange={(e) => set(e.target.value)}
              placeholder="Ask about a role, skill or document…"
            />
          </label>
          <AINotice />
          <div className="row">
            <small>
              {docs.data?.length
                ? 'Relevant passages from your files will be included.'
                : 'General career guidance'}
            </small>
            <AIPending busy={ask.isPending} label="Sending…">
              Send <Send />
            </AIPending>
          </div>
        </form>
      </section>
      <section className="card stack">
        <h2>Reference documents</h2>
        <Upload
          documents
          busy={upload.isPending}
          choose={(file) => {
            const body = new FormData();
            body.append('document', file);
            upload.mutate({ url: '/rag/upload', body });
          }}
        />
        <Failure error={upload.error} />
        <State query={docs} />
        {docs.data?.map((d) => (
          <div key={d._id} className="line">
            <span>
              {d.title}
              <small>{date(d.createdAt)}</small>
            </span>
            <Remove title={d.title} url={'/rag/documents/' + d._id} />
          </div>
        ))}
      </section>
    </div>
  );
}
