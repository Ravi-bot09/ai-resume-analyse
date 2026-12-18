import { trialLimits } from 'shared';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowDown } from 'lucide-react';
import { Brand, Theme } from '@/components/ui/Controls';
import { pages } from '@/lib/navigation';
import { useAuthStore } from '@/store/authStore';

function Flight() {
  return (
    <svg className="flight" aria-hidden="true" viewBox="0 0 540 380" fill="none">
      <defs>
        <pattern id="hatch" patternUnits="userSpaceOnUse" width="4" height="4">
          <path stroke="currentColor" strokeWidth=".7" d="M0 4 4 0" />
        </pattern>
      </defs>
      <g stroke="currentColor" strokeWidth=".8" opacity=".27">
        {Array.from({ length: 26 }, (_, i) => (
          <path
            key={i}
            d={
              'M 0 ' +
              (280 + i * 3) +
              ' C 118 ' +
              (199 + i * 6) +
              ' 154 ' +
              (385 - i * 2) +
              ' 261 ' +
              (288 + i * 2.7) +
              ' S 426 ' +
              (268 + i * 4) +
              ' 540 ' +
              (154 + i * 6.4)
            }
          />
        ))}
      </g>
      <path
        stroke="currentColor"
        strokeDasharray="6 6"
        strokeWidth="1.7"
        d="M44 209C165 248 230 105 157 129C86 152 209 258 306 147"
      />
      <circle cx="44" cy="209" r="5" fill="var(--accent)" />
      <g stroke="currentColor" strokeLinejoin="round" strokeWidth="2">
        <path d="M224 107 474 33 376 207 317 151 288 178 290 127Z" fill="var(--surface)" />
        <path d="M290 127 474 33 312 143 288 178Z" fill="url(#hatch)" />
        <path d="M288 178 312 143 328 159Z" fill="currentColor" />
        <path d="M312 143 474 33 376 207Z" fill="var(--surface)" />
        <path d="M312 143 474 33 376 207Z" fill="var(--accent)" opacity=".12" stroke="none" />
        <path d="M312 143 474 33" stroke="var(--accent)" strokeWidth="3" />
      </g>
    </svg>
  );
}
const descriptions = [
  'Keep resume versions together and preview the text employers will see.',
  'Get feedback on structure, wording and the impact of your work.',
  'Compare a job posting with your resume to spot missing skills.',
  'Practice role-specific questions and review feedback on each answer.',
  'Turn a target role into weekly topics and track completed tasks.',
  'Ask questions about your notes and check the cited passages.',
];
export default function Landing() {
  const user = useAuthStore((s) => s.user);
  const target = user ? '/dashboard' : '/signup';
  return (
    <div className="landing">
      <header>
        <nav className="row wrap">
          <div className="inline">
            <Brand />
            <a href="#features" className="desktop">
              Features
            </a>
            <a className="desktop" href="#guide">
              How it works
            </a>
          </div>
          <div className="inline">
            <Theme />
            {!user && <Link to="/login">Log in</Link>}
            <Link className="btn primary" to={target}>
              {user ? 'Overview' : 'Get started'}
            </Link>
          </div>
        </nav>
      </header>
      <main>
        <section className="hero wrap">
          <div>
            <h1>
              Get ready for
              <br />
              your next role.
            </h1>
            <p>
              Review your resume, match it to a job description, and practice interviews with an AI
              career coach.
            </p>
            <div className="inline">
              <Link to={user ? target : '/trial'} className="btn primary">
                {user ? 'Open workspace' : 'Try as guest'}
                <ArrowRight />
              </Link>
              <a href="#guide">
                How it works <ArrowDown />
              </a>
            </div>
            {!user && (
              <small className="trial-note">
                No signup needed for {trialLimits.resume} resume analyses, {trialLimits.match} job
                matches and {trialLimits.interview} mock interview.
              </small>
            )}
          </div>
          <Flight />
        </section>
        <section className="wrap toolkit" id="features">
          <h2>Your career toolkit</h2>
          <div className="tools">
            {pages.slice(1, 7).map(([path, name, Icon], i) => (
              <article key={path}>
                <Icon />
                <h3>{name}</h3>
                <p>{descriptions[i]}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="wrap guide" id="guide">
          <h2>How it works</h2>
          {[
            'Upload a searchable PDF to your private workspace.',
            'Choose a job posting and review where your skills fit.',
            'Practice your answers and build a weekly learning plan.',
          ].map((s, i) => (
            <p key={s}>
              <strong>0{i + 1}</strong>
              {s}
            </p>
          ))}
          <Link className="btn primary" to={target}>
            {user ? 'Open workspace' : 'Create account'}
            <ArrowRight />
          </Link>
        </section>
      </main>
      <footer className="row wrap">
        <Brand />
        <a href="#features">Features</a>
      </footer>
    </div>
  );
}
