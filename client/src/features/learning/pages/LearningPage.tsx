import { date } from '@/lib/data';
import { queryClient } from '@/lib/queryClient';
import { useState } from 'react';
import type { IRoadmap } from 'shared';
import { useAction, useData, formValues } from '@/lib/data';
import { Failure, AIPending, State, AINotice, Meter } from '@/components/ui/Controls';
import { Remove } from '@/features/resume/Upload';

function Plan({ id }: { id: string }) {
  const url = '/learning/' + id;
  const plan = useData<IRoadmap>(url);
  const [saving, setSaving] = useState<{ key: string; checked: boolean }>();
  const toggle = useAction<IRoadmap>((updated) => queryClient.setQueryData([url], updated));
  function toggleTopic(weekIndex: number, topicIndex: number) {
    setSaving({
      key: weekIndex + '-' + topicIndex,
      checked: !plan.data?.roadmap[weekIndex].topics[topicIndex].isCompleted,
    });
    toggle.mutate(
      { method: 'patch', url: url + '/toggle', body: { weekIndex, topicIndex } },
      { onSettled: () => setSaving(undefined) },
    );
  }
  const p = plan.data;
  if (!p) return <State query={plan} />;
  const { completedTopics, totalTopics } = p.progress;
  return (
    <section className="card stack">
      <h2>{p.targetRole}</h2>
      <p>{p.goal}</p>
      <small>{p.targetSkills.join(' · ')}</small>
      <Meter
        label={completedTopics + ' of ' + totalTopics + ' topics completed'}
        value={totalTopics ? (completedTopics / totalTopics) * 100 : 0}
      />
      <Failure error={toggle.error} />
      {p.roadmap.map((week, wi) => (
        <div key={wi}>
          <h3>
            Week {week.week} · {week.theme}
          </h3>
          {week.topics.map((t, ti) => (
            <div className="topic" key={ti}>
              <label className="inline">
                <input
                  type="checkbox"
                  checked={saving?.key === wi + '-' + ti ? saving.checked : t.isCompleted}
                  disabled={toggle.isPending || plan.isFetching}
                  onChange={() => toggleTopic(wi, ti)}
                />
                {t.name}
              </label>
              <small>
                Day {t.day} · {t.estimatedHours} h ·{' '}
                {saving?.key === wi + '-' + ti
                  ? 'Saving…'
                  : t.isCompleted
                    ? 'Completed'
                    : 'Pending'}
              </small>
              <p>{t.description}</p>
              {t.resources
                .filter((r) => /^https:\/\//.test(r.url))
                .map((r, i) => (
                  <a key={i} className="textlink" target="_blank" rel="noreferrer" href={r.url}>
                    {r.title}
                  </a>
                ))}
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
export default function LearningPage() {
  const plans = useData<IRoadmap[]>('/learning');
  const [active, set] = useState('');
  const create = useAction<IRoadmap>((p) => set(p._id));
  const id = active || plans.data?.[0]?._id;
  return (
    <div className="columns">
      <div className="stack">
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = formValues(e.currentTarget);
            create.mutate({
              url: '/learning/generate',
              body: {
                targetRole: f.targetRole,
                currentSkills: f.currentSkills
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                durationWeeks: Number(f.durationWeeks),
              },
            });
          }}
        >
          <h2>Build a learning plan</h2>
          <label>
            Target role
            <input name="targetRole" required maxLength={120} />
          </label>
          <label>
            Current skills
            <textarea
              rows={3}
              name="currentSkills"
              placeholder="Separate skills with commas"
              required
            />
          </label>
          <label>
            Weeks (1–24)
            <input name="durationWeeks" type="number" required defaultValue={4} min={1} max={24} />
          </label>
          <AINotice />
          <Failure error={create.error} />
          <AIPending busy={create.isPending} label="Planning…">
            Create plan
          </AIPending>
        </form>
        <section className="card">
          <h2>Saved plans</h2>
          <State query={plans} />
          {plans.data?.length === 0 && <p>No plans yet.</p>}
          {plans.data?.map((p) => (
            <div key={p._id} className="line">
              <button className="plain" onClick={() => set(p._id)}>
                {p.targetRole}
                <small>
                  {p.duration} weeks · {date(p.createdAt)}
                </small>
              </button>
              <Remove title={p.targetRole} url={'/learning/' + p._id} done={() => set('')} />
            </div>
          ))}
        </section>
      </div>
      {id ? (
        <Plan key={id} id={id} />
      ) : (
        <section className="card">
          <h2>Weekly milestones</h2>
          <p>Choose a target role to get topics, study resources and a checklist for each week.</p>
        </section>
      )}
    </div>
  );
}
