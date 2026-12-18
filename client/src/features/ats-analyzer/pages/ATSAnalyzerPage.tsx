import { date } from '@/lib/data';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { IResume } from 'shared';
import { useAction, useData, type Analysis } from '@/lib/data';
import { Upload, SelectResume } from '@/features/resume/Upload';
import { Failure, State, Points, Meter, AINotice, AIPending } from '@/components/ui/Controls';
export default function ATSAnalyzerPage() {
  const [params] = useSearchParams();
  const [id, setId] = useState(params.get('resume') || '');
  const [file, setFile] = useState<File>();
  const [active, setActive] = useState<Analysis>();
  const history = useData<Analysis[]>('/ats');
  const resumes = useData<IResume[]>('/resumes');
  const analyze = useAction<Analysis>(setActive);
  const selected = active || history.data?.[0];
  const report = selected?.report;
  return (
    <div className="columns">
      <div className="stack">
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            const body = new FormData();
            if (file) body.append('resume', file);
            analyze.mutate({ url: '/ats/analyze', body: file ? body : { resumeId: id } });
          }}
        >
          <h2>Review a resume</h2>
          <Upload
            busy={analyze.isPending}
            choose={(f) => {
              setFile(f);
              setId('');
            }}
          />
          {file ? (
            <div className="row">
              {file.name}
              <button type="button" onClick={() => setFile(undefined)}>
                Remove
              </button>
            </div>
          ) : (
            <>
              <State query={resumes} />
              <SelectResume resumes={resumes.data || []} id={id} set={setId} />
            </>
          )}
          <AINotice />
          <Failure error={analyze.error} />
          <AIPending busy={analyze.isPending} label="Reviewing…">
            Analyze resume
          </AIPending>
        </form>
        <section className="card">
          <h2>Analysis history</h2>
          <State query={history} />
          {history.data?.length === 0 && <p>No reports yet.</p>}
          {history.data?.map((a) => (
            <button key={a._id} className="line" onClick={() => setActive(a)}>
              <span>
                {a.title}
                <small>{date(a.createdAt)}</small>
              </span>
              {a.report.overallScore}%
            </button>
          ))}
        </section>
      </div>
      <section className="card stack">
        <h2>Resume quality estimate</h2>
        <p>AI feedback for your own review. This score does not come from an employer’s ATS.</p>
        {report ? (
          <>
            <h3>{selected?.title}</h3>
            <strong className="number">{report.overallScore}%</strong>
            {report.breakdown.map((b, i) => (
              <Meter key={i} label={b.label} value={b.score} />
            ))}
            <Points title="Strengths" items={report.strengths} />
            <Points title="Weaknesses" items={report.weaknesses} />
            <Points title="Suggested changes" items={report.improvements} />
          </>
        ) : (
          <div className="empty">
            Choose a PDF to see feedback on its structure, skills and impact.
          </div>
        )}
      </section>
    </div>
  );
}
