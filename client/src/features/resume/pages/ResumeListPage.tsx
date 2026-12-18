import { date } from '@/lib/data';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Download } from 'lucide-react';
import type { IResume } from 'shared';
import toast from 'react-hot-toast';
import { useData, useAction, useConfig } from '@/lib/data';
import { Failure, Modal, State, AINotice, Points } from '@/components/ui/Controls';
import { Remove, Upload } from '../Upload';
import api, { message } from '@/lib/api';

export default function ResumeListPage() {
  const config = useConfig();
  const resumes = useData<IResume[]>('/resumes');
  const [id, set] = useState('');
  const preview = useData<IResume>(id ? '/resumes/' + id : '');
  const upload = useAction<IResume>((r) => {
    toast.success('Resume saved');
    set(r._id);
  });
  const parse = useAction(() =>
    toast.success('Details extracted. Check them against your resume.'),
  );
  async function download(r: IResume) {
    try {
      const { data } = await api.get('/resumes/' + r._id + '/file', { responseType: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(data);
      a.download = r.originalFileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) {
      toast.error(message(e));
    }
  }
  return (
    <div className="stack">
      <div className="intro">
        <h2>Resume library</h2>
        <p>Keep versions together. Uploading a file does not send it to Gemini.</p>
      </div>
      <Upload
        busy={upload.isPending}
        choose={(file) => {
          const body = new FormData();
          body.append('resume', file);
          upload.mutate({ url: '/resumes/upload', body });
        }}
      />
      <Failure error={upload.error} />
      <State query={resumes} />
      <section className="card">
        <h2>Saved resumes</h2>
        {resumes.data?.length === 0 && <p>Your uploaded PDFs will appear here.</p>}
        {resumes.data?.map((r) => (
          <div className="line" key={r._id}>
            <FileText />
            <button className="plain" onClick={() => set(r._id)}>
              {r.title}
              <small>
                Version {r.version} · {date(r.createdAt)}
              </small>
            </button>
            <button className="icon" aria-label={'Download ' + r.title} onClick={() => download(r)}>
              <Download />
            </button>
            <Remove title={r.title} url={'/resumes/' + r._id} />
          </div>
        ))}
      </section>
      {id && (
        <Modal
          title={preview.data?.title || 'Resume preview'}
          close={() => {
            set('');
            parse.reset();
          }}
        >
          <State query={preview} />
          {preview.data && (
            <>
              <h3>Extracted text</h3>
              <pre>{preview.data.extractedText}</pre>
              <Points title="Extracted skills" items={preview.data.parsedData?.skills} />
              <AINotice />
              <Failure error={parse.error} />
              <div className="inline">
                <button
                  disabled={!config.data || config.data.aiPolicy === 'off' || parse.isPending}
                  onClick={() => parse.mutate({ url: '/resumes/' + id + '/parse' })}
                >
                  {parse.isPending ? 'Extracting…' : 'Extract details'}
                </button>
                <Link className="btn primary" to={'/ats-analyzer?resume=' + id}>
                  Analyze resume
                </Link>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
