import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSearch, BriefcaseBusiness, MessagesSquare } from 'lucide-react';
import {
  trialLimits,
  trialQuestions,
  type TrialTool,
  type TrialStatus,
  type TrialResult,
  type TrialReport,
} from 'shared';
import { Brand, Theme, Failure, State, Points, Pending } from '@/components/ui/Controls';
import { Upload } from '@/features/resume/Upload';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';
import { useConfig } from '@/lib/data';

const tools = {
  resume: {
    name: 'Resume analysis',
    icon: FileSearch,
    action: 'Analyze resume',
    description: 'Check your PDF for key sections, action verbs and measurable results.',
  },
  match: {
    name: 'Job match',
    icon: BriefcaseBusiness,
    action: 'Compare with job',
    description: 'See which terms from the posting appear in your resume.',
  },
  interview: {
    name: 'Mock interview',
    icon: MessagesSquare,
    action: 'Review answers',
    description:
      'Answer three questions about your experience. One completed review counts as one interview.',
  },
};
const toolIds = Object.keys(tools) as TrialTool[];

export default function TrialPage() {
  const { user, isLoading } = useAuthStore();
  if (isLoading)
    return (
      <main className="center" role="status">
        Connecting…
      </main>
    );
  return <QuickChecks key={user?._id ?? 'guest'} account={user?._id} />;
}

function QuickChecks({ account }: { account?: string }) {
  const [params, setParams] = useSearchParams();
  const tool = toolIds.find((id) => id === params.get('tool')) ?? 'resume';
  const { name, action, description } = tools[tool];
  const from = '/trial?tool=' + tool;
  const [file, choose] = useState<File>();
  const [job, setJob] = useState('');
  const [role, setRole] = useState('');
  const [answers, setAnswers] = useState<string[]>(() => trialQuestions.map(() => ''));
  const [reports, setReports] = useState<Partial<Record<TrialTool, TrialReport>>>({});
  const resultRef = useRef<HTMLDivElement>(null);
  const report = reports[tool];
  const config = useConfig();
  const [coaching, setCoaching] = useState(false);
  const policy = config.data?.aiPolicy;
  const cache = useQueryClient();
  const key = ['trial', account];
  const status = useQuery({
    queryKey: key,
    queryFn: async () => {
      const start = async () => (await api.post<{ data: TrialStatus }>('/trial/session')).data.data;
      return navigator.locks ? navigator.locks.request('career-trial', start) : start();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const remaining = status.data?.remaining;
  const spent = remaining?.[tool] === 0;
  const review = useMutation({
    gcTime: 0,
    mutationFn: async (id: TrialTool) => {
      const body = new FormData();
      if (file && id !== 'interview') body.append('resume', file);
      if (id === 'match') body.append('jobDescription', job);
      const response = await api.post<{ data: TrialResult }>(
        '/trial/' + id,
        id === 'interview' ? { role, answers } : body,
        { params: coaching ? { coaching: policy } : undefined },
      );
      return response.data.data;
    },
    onSuccess: ({ report, remaining }, id) => {
      cache.setQueryData(key, { remaining });
      setReports((previous) => ({ ...previous, [id]: report }));
    },
    onSettled: () => {
      void cache.invalidateQueries({ queryKey: key });
    },
  });
  const busy = review.isPending;
  useEffect(() => {
    if (review.isSuccess && review.variables === tool) resultRef.current?.focus();
  }, [review.isSuccess, review.variables, tool]);
  return (
    <>
      <header className="trial-header">
        <nav className="row wrap">
          <Brand />
          <div className="inline">
            <Theme />
            {account ? (
              <Link className="btn" to="/dashboard">
                Workspace
              </Link>
            ) : (
              <Link className="btn" to="/login" state={{ from }}>
                Log in
              </Link>
            )}
          </div>
        </nav>
      </header>
      <main className="trial wrap stack">
        <div className="intro">
          <h1>{account ? 'Quick checks' : 'Free guest trial'}</h1>
          <p>
            {account
              ? 'Your guest limits no longer apply.'
              : 'Choose a tool to start. Each has its own free limit in this browser.'}{' '}
            Results stay on this page only.
          </p>
        </div>
        <State query={status} />
        {status.data && (
          <>
            <div className="trial-tools" role="group" aria-label="Practice tools">
              {toolIds.map((id) => {
                const item = tools[id];
                return (
                  <button
                    key={id}
                    disabled={busy}
                    aria-pressed={tool === id}
                    onClick={() => {
                      review.reset();
                      setCoaching(false);
                      setParams({ tool: id }, { replace: true });
                    }}
                  >
                    <item.icon aria-hidden="true" />
                    <strong>{item.name}</strong>
                    {remaining && (
                      <small>
                        {remaining[id]} of {trialLimits[id]} left
                      </small>
                    )}
                  </button>
                );
              })}
            </div>
            {spent && (
              <div className="trial-limit card stack" role="status" tabIndex={-1} ref={resultRef}>
                <div>
                  <h2>{name} limit reached</h2>
                  <p>
                    Log in to continue with this tool.{' '}
                    {remaining && Object.values(remaining).some((n) => n > 0)
                      ? 'You can still use your other free turns.'
                      : ''}
                  </p>
                </div>
                <div className="inline">
                  <Link className="btn primary" to="/login" state={{ from }}>
                    Log in to continue
                  </Link>
                  <Link className="btn" to="/signup" state={{ from }}>
                    Create account
                  </Link>
                </div>
              </div>
            )}
            {report && (
              <div
                className="card stack"
                aria-label={name + ' results'}
                role="region"
                tabIndex={-1}
                ref={spent ? undefined : resultRef}
              >
                <div>
                  <h2>{name} results</h2>
                  <p>{report.summary}</p>
                </div>
                {report.sections.map((section) => (
                  <Points key={section.title} {...section} />
                ))}
                <Points title="AI coaching" items={report.coaching} />
              </div>
            )}
            {!spent && (
              <form
                className="card stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!busy) review.mutate(tool);
                }}
              >
                <div>
                  <h2>{name}</h2>
                  <p>{description}</p>
                </div>
                {tool === 'interview' ? (
                  <>
                    <label>
                      Target role
                      <input
                        required
                        maxLength={120}
                        disabled={busy}
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                      />
                    </label>
                    {trialQuestions.map((question, i) => (
                      <label key={question}>
                        {i + 1}. {question}
                        <textarea
                          required
                          rows={3}
                          maxLength={6000}
                          disabled={busy}
                          value={answers[i]}
                          onChange={(e) =>
                            setAnswers(
                              answers.map((answer, index) =>
                                index === i ? e.target.value : answer,
                              ),
                            )
                          }
                        />
                      </label>
                    ))}
                  </>
                ) : (
                  <>
                    <Upload choose={choose} busy={busy} />
                    {file && (
                      <div className="row">
                        <strong>{file.name}</strong>
                        <button type="button" disabled={busy} onClick={() => choose(undefined)}>
                          Remove
                        </button>
                      </div>
                    )}
                    {tool === 'match' && (
                      <label>
                        Job description
                        <textarea
                          required
                          rows={6}
                          minLength={50}
                          maxLength={10000}
                          placeholder="Paste at least 50 characters from the job posting"
                          disabled={busy}
                          value={job}
                          onChange={(e) => setJob(e.target.value)}
                        />
                      </label>
                    )}
                  </>
                )}
                <State query={config} />
                {policy === 'off' && <small>Rule-based feedback only. AI coaching is off.</small>}
                {policy && policy !== 'off' && (
                  <div>
                    <label className="inline">
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={coaching}
                        onChange={(e) => setCoaching(e.target.checked)}
                      />
                      Add AI coaching to the rule-based checks
                    </label>
                    <small>
                      {policy === 'synthetic'
                        ? 'Testing only. Send synthetic examples to Gemini. Never enter real or confidential information.'
                        : 'If checked, your submission goes to Gemini for feedback. Only share information you have permission to use.'}
                    </small>
                  </div>
                )}
                {review.variables === tool && <Failure error={review.error} />}
                {!config.data || (tool !== 'interview' && !file) ? (
                  <button disabled className="primary">
                    {action}
                  </button>
                ) : (
                  <Pending busy={busy}>{action}</Pending>
                )}
              </form>
            )}
          </>
        )}
      </main>
    </>
  );
}
