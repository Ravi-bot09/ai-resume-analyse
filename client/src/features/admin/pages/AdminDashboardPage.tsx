import { useConfig } from '@/lib/data';
import { State } from '@/components/ui/Controls';
export default function AdminDashboardPage() {
  const config = useConfig();
  return (
    <section className="card stack">
      <h2>Service configuration</h2>
      <State query={config} />
      {config.data && (
        <>
          <p>Google login · {config.data.googleEnabled ? 'Configured' : 'Off'}</p>
          <p>Password recovery · {config.data.emailEnabled ? 'Configured' : 'Off'}</p>
          <p>Gemini data policy · {config.data.aiPolicy}</p>
        </>
      )}
    </section>
  );
}
