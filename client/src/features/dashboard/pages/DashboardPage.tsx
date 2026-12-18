import { date } from '@/lib/data';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Clock3 } from 'lucide-react';
import type { IResume, IJDMatch, IInterview, IRoadmap, IRAGQuery } from 'shared';
import { useData, type Analysis } from '@/lib/data';
import { State } from '@/components/ui/Controls';
import { useAuthStore } from '@/store/authStore';
import { pages } from '@/lib/navigation';

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)!;
  const resumes = useData<IResume[]>('/resumes');
  const ats = useData<Analysis[]>('/ats');
  const jobs = useData<IJDMatch[]>('/jd-matcher');
  const interviews = useData<IInterview[]>('/interviews');
  const plans = useData<IRoadmap[]>('/learning');
  const chat = useData<IRAGQuery[]>('/rag/history');
  const queries = [resumes, ats, jobs, interviews, plans, chat];
  const loading = queries.find((q) => q.isError || q.isLoading);
  if (loading) return <State query={loading} />;
  const done = interviews.data?.filter((i) => i.status === 'completed') || [];
  const progress = plans.data?.[0]?.progress;
  const scores = [
    ats.data?.[0]?.report.overallScore,
    jobs.data?.[0]?.matchResult.overallMatch,
    done[0]?.overallScores?.overallScore,
    progress?.totalTopics ? (100 * progress.completedTopics) / progress.totalTopics : undefined,
  ];
  const labels = ['Resume quality', 'Job match', 'Interview score', 'Learning progress'];
  const actions = [
    'Upload a resume',
    'Review your resume',
    'Compare a job posting',
    'Practice an interview',
    'Build a study plan',
    'Ask about your notes',
  ];
  const next = actions
    .map((label, i) => ({ label, i }))
    .filter(({ i }) => i === 5 || !queries[i].data?.length || (i === 3 && !done.length));
  const activity = queries
    .flatMap(
      (q, i) =>
        q.data?.map((item) => ({
          time: 'updatedAt' in item ? item.updatedAt : item.createdAt,
          i,
          title:
            'title' in item
              ? item.title
              : 'config' in item
                ? item.config.role
                : 'matchResult' in item
                  ? item.roleName || 'Job comparison'
                  : 'goal' in item
                    ? item.targetRole
                    : item.question,
        })) || [],
    )
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time))
    .slice(0, 6);
  return (
    <div className="stack wide-gap">
      <div className="intro">
        <h2>Welcome, {user.name.split(' ')[0]}</h2>
        <p>
          {activity.length
            ? 'Your latest results and recent work.'
            : 'Start with a resume or a practice interview.'}{' '}
          <Link className="textlink" to="/trial">
            Open quick checks
          </Link>
        </p>
      </div>
      <section className="metrics">
        {scores.map((value, i) => {
          const [url, , Icon] = pages[i + 2];
          return (
            <Link className="card stack" key={url} to={url}>
              <div className="inline">
                <Icon />
                {labels[i]}
              </div>
              <strong className="number">{value == null ? '—' : Math.round(value) + '%'}</strong>
              {value != null ? (
                <progress max="100" value={value} aria-label={labels[i]} />
              ) : (
                <small>No results yet</small>
              )}
            </Link>
          );
        })}
      </section>
      <div className="columns">
        <section className="card">
          <h2>Recent activity</h2>
          {!activity.length && (
            <div className="empty">
              <Clock3 />
              <h3>No activity yet</h3>
              <p>Uploaded resumes and saved results will appear here.</p>
            </div>
          )}
          {activity.map(({ time, i, title }, index) => {
            const [url, name, Icon] = pages[i + 1];
            return (
              <Link className="line" key={index} to={url}>
                <Icon />
                <div>
                  {title}
                  <small>{name}</small>
                </div>
                <small>{date(time)}</small>
              </Link>
            );
          })}
        </section>
        <section className="card">
          <h2>Next steps</h2>
          {(next.length > 1
            ? next
            : [
                { i: 4, label: 'Continue learning' },
                { i: 3, label: 'Practice another interview' },
                ...next,
              ]
          )
            .slice(0, 4)
            .map(({ label, i }) => {
              const [url, , Icon] = pages[i + 1];
              return (
                <Link className="line" key={i} to={url}>
                  <Icon />
                  <span>{label}</span>
                  <ArrowRight />
                </Link>
              );
            })}
          <Link className="line muted" to="/resumes">
            {resumes.data?.length} saved {resumes.data?.length === 1 ? 'resume' : 'resumes'}
            <ArrowUpRight />
          </Link>
        </section>
      </div>
      <small>AI scores are coaching estimates. Employers use their own assessment methods.</small>
    </div>
  );
}
