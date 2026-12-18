import { date } from '@/lib/data';
import { useState } from 'react';
import type { IJDMatch, IResume } from 'shared';
import { useData, useAction, formValues } from '@/lib/data';
import { State, Failure, AINotice, AIPending, Points, Meter } from '@/components/ui/Controls';
import { SelectResume, Remove } from '@/features/resume/Upload';
export default function JDMatcherPage() {
  const resumes = useData<IResume[]>('/resumes');
  const history = useData<IJDMatch[]>('/jd-matcher');
  const [id, set] = useState('');
  const [active, show] = useState<IJDMatch>();
  const match = useAction<IJDMatch>(show);
  const selected = active || history.data?.[0];
  const report = selected?.matchResult;
  return (
    <div className="columns">
      <div className="stack">
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            match.mutate({ url: '/jd-matcher/analyze', body: formValues(e.currentTarget) });
          }}
        >
          <h2>Compare a job posting</h2>
          <State query={resumes} />
          <SelectResume resumes={resumes.data || []} id={id} set={set} />
          <div className="pair">
            <label>
              Company (optional)
              <input name="companyName" maxLength={120} />
            </label>
            <label>
              Role (optional)
              <input name="roleName" maxLength={120} />
            </label>
          </div>
          <label>
            Job description
            <textarea
              name="jobDescription"
              required
              rows={9}
              minLength={50}
              maxLength={10000}
              placeholder="Paste the responsibilities and requirements here…"
            />
          </label>
          <small>50 to 10,000 characters</small>
          <AINotice />
          <Failure error={match.error} />
          {resumes.data?.length ? (
            <AIPending busy={match.isPending} label="Comparing…">
              Compare with resume
            </AIPending>
          ) : null}
        </form>
        <section className="card">
          <h2>Saved matches</h2>
          <State query={history} />
          {history.data?.length === 0 && <p>No matches yet.</p>}
          {history.data?.map((m) => (
            <div key={m._id} className="line">
              <button className="plain" onClick={() => show(m)}>
                {m.roleName || m.companyName || m.jobDescription.slice(0, 40)}
                <small>{date(m.createdAt)}</small>
              </button>
              {m.matchResult.overallMatch}%
              <Remove title="match" url={'/jd-matcher/' + m._id} done={() => show(undefined)} />
            </div>
          ))}
        </section>
      </div>
      <section className="card stack">
        <h2>Match estimate</h2>
        {report && selected ? (
          <>
            <h3>
              {selected.roleName} {selected.companyName}
            </h3>
            <strong className="number">{report.overallMatch}%</strong>
            <Meter label="Skill coverage" value={report.skillMatch.percentage} />
            <Points title="Matched skills" items={report.skillMatch.matched} />
            <Points title="Missing skills" items={report.skillMatch.missing} />
            <Meter label="Experience" value={report.experienceMatch.score} />
            <p>{report.experienceMatch.feedback}</p>
            <h3>Interview difficulty · {report.interviewDifficulty.level}</h3>
            <p>{report.interviewDifficulty.reasoning}</p>
            <Points title="Recommendations" items={report.tailoredSuggestions} />
            <Points title="Cover letter points" items={report.coverLetterPoints} />
            <details>
              <summary>Keywords and original posting</summary>
              {Object.entries(report.keywordAnalysis).map(([k, v]) => (
                <Points
                  key={k}
                  title={k}
                  items={v.map((x) => x.keyword + (x.found ? ' · found' : ' · missing'))}
                />
              ))}
              <pre>{selected.jobDescription}</pre>
            </details>
          </>
        ) : (
          <p>Select a resume and paste the posting to see skills, gaps and recommendations.</p>
        )}
      </section>
    </div>
  );
}
