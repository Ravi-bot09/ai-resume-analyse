import { date } from '@/lib/data';
import { useState } from 'react';
import {
  EXPERIENCE_LEVELS,
  INTERVIEW_TYPES,
  type IInterview,
  type IInterviewQuestion,
} from 'shared';
import { useAction, useData, useConfig, formValues } from '@/lib/data';
import { Failure, AIPending, State, AINotice, Meter, Points } from '@/components/ui/Controls';

function Review({ item }: { item: IInterviewQuestion }) {
  const feedback = item.evaluation;
  return feedback ? (
    <div className="stack">
      <p>{item.userAnswer}</p>
      <Meter label="Answer score" value={feedback.score} />
      <Points title="Strengths" items={feedback.strengths} />
      <Points title="Improvements" items={feedback.improvements} />
      <h3>Suggested answer</h3>
      <p>{feedback.idealAnswer}</p>
    </div>
  ) : null;
}
function Session({ id, close }: { id: string; close: () => void }) {
  const configQuery = useConfig();
  const url = '/interviews/' + id;
  const session = useData<IInterview>(url);
  const interview = session.data;
  const [review, set] = useState<IInterviewQuestion>();
  const answer = useAction<IInterviewQuestion>(set);
  const finish = useAction<IInterview>();
  if (!interview) return <State query={session} />;
  const { config, questions, finalFeedback, overallScores } = interview;
  const index = questions.findIndex((q) => !q.userAnswer);
  const current = questions[index];
  const report = interview.status === 'completed';
  return (
    <div className="stack narrow">
      <div className="row">
        <h2>
          {config.role} · {config.company}
        </h2>
        <button onClick={close} disabled={answer.isPending || finish.isPending}>
          Back to interviews
        </button>
      </div>
      <State query={session} />
      {report && overallScores && finalFeedback ? (
        <section className="card stack">
          <h2>Performance report</h2>
          <strong className="number">{overallScores.overallScore}%</strong>
          <h3>{finalFeedback.readinessLevel}</h3>
          <p>{finalFeedback.summary}</p>
          <Meter label="Communication" value={overallScores.communication} />
          <Meter label="Technical" value={overallScores.technical} />
          <Meter label="Confidence" value={overallScores.confidence} />
          <Meter label="Problem solving" value={overallScores.problemSolving} />
          <Points title="Strengths" items={finalFeedback.topStrengths} />
          <Points title="Areas to improve" items={finalFeedback.areasToImprove} />
          <Points title="Recommended resources" items={finalFeedback.recommendedResources} />
        </section>
      ) : (
        <section className="card stack">
          <AINotice />
          {review ? (
            <>
              <h2>{review.question}</h2>
              <Review item={review} />
              {current && (
                <button disabled={session.isFetching} onClick={() => set(undefined)}>
                  Next question
                </button>
              )}
            </>
          ) : current ? (
            <form
              key={index}
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                answer.mutate({
                  url: url + '/answer',
                  body: { ...formValues(e.currentTarget), questionIndex: index },
                });
              }}
            >
              <small>
                Question {index + 1} of {questions.length} · {current.category}
              </small>
              <h2>{current.question}</h2>
              <label>
                Your answer
                <textarea name="answer" required rows={8} maxLength={6000} />
              </label>
              <Failure error={answer.error} />
              <AIPending busy={answer.isPending} label="Evaluating…">
                Submit answer
              </AIPending>
            </form>
          ) : (
            <h2>All questions answered</h2>
          )}
          {!current && (
            <button
              className="primary"
              disabled={
                finish.isPending ||
                session.isFetching ||
                !configQuery.data ||
                configQuery.data.aiPolicy === 'off'
              }
              onClick={() => finish.mutate({ url: url + '/finish' })}
            >
              {finish.isPending ? 'Preparing report…' : 'Finish and view report'}
            </button>
          )}
          <Failure error={finish.error} />
        </section>
      )}
      {questions
        .filter((q) => q.evaluation)
        .map((q, i) => (
          <details className="card" key={i}>
            <summary>
              {i + 1}. {q.question}
            </summary>
            <Review item={q} />
          </details>
        ))}
    </div>
  );
}
export default function MockInterviewPage() {
  const [id, set] = useState('');
  const history = useData<IInterview[]>('/interviews');
  const start = useAction<IInterview>((i) => set(i._id));
  return id ? (
    <Session id={id} close={() => set('')} />
  ) : (
    <div className="columns">
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = formValues(e.currentTarget);
          start.mutate({
            url: '/interviews/start',
            body: { ...f, numberOfQuestions: Number(f.numberOfQuestions) },
          });
        }}
      >
        <h2>Practice an interview</h2>
        <label>
          Company
          <input name="company" maxLength={120} required />
        </label>
        <label>
          Target role
          <input name="role" maxLength={120} required />
        </label>
        <div className="pair">
          <label>
            Experience
            <select name="experienceLevel">
              {EXPERIENCE_LEVELS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Interview type
            <select name="interviewType">
              {INTERVIEW_TYPES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Questions (3–15)
          <input
            name="numberOfQuestions"
            type="number"
            min={3}
            max={15}
            defaultValue={5}
            required
          />
        </label>
        <AINotice />
        <Failure error={start.error} />
        <AIPending busy={start.isPending} label="Preparing questions…">
          Start interview
        </AIPending>
      </form>
      <section className="card">
        <h2>Interview history</h2>
        <State query={history} />
        {history.data?.length === 0 && (
          <p>Resume a session or review your performance here after your first interview.</p>
        )}
        {history.data?.map((i) => (
          <button key={i._id} className="line" onClick={() => set(i._id)}>
            <span>
              {i.config.role} · {i.config.company}
              <small>{date(i.createdAt)}</small>
            </span>
            {i.overallScores ? i.overallScores.overallScore + '%' : 'Resume'}
          </button>
        ))}
      </section>
    </div>
  );
}
