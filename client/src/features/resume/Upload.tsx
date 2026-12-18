import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { IResume } from 'shared';
import { Failure, Modal } from '@/components/ui/Controls';
import { useAction } from '@/lib/data';

export function Upload({
  choose,
  busy,
  documents = false,
}: {
  choose: (file: File) => void;
  busy: boolean;
  documents?: boolean;
}) {
  const { getRootProps, getInputProps, isDragActive, fileRejections } = useDropzone({
    multiple: false,
    maxSize: 10485760,
    disabled: busy,
    accept: documents
      ? { 'application/pdf': ['.pdf'], 'text/plain': ['.txt', '.md'] }
      : { 'application/pdf': ['.pdf'] },
    onDropAccepted: (files) => {
      if (files[0]) choose(files[0]);
    },
  });
  return (
    <div>
      <div
        {...getRootProps({
          className: 'drop ' + (isDragActive ? 'over' : ''),
          role: 'button',
          'aria-label': 'Choose file',
        })}
      >
        <input {...getInputProps()} />
        <UploadCloud />
        <strong>{busy ? 'Processing…' : 'Drop a file here or browse'}</strong>
        <small>
          {documents ? 'PDF, TXT or Markdown' : 'Searchable PDF, up to 5 pages'} · 10 MB maximum
        </small>
      </div>
      {!!fileRejections.length && <p role="alert">Choose one supported file under 10 MB.</p>}
    </div>
  );
}
export function SelectResume({
  resumes,
  id,
  set,
}: {
  resumes: IResume[];
  id: string;
  set: (id: string) => void;
}) {
  return resumes.length ? (
    <label>
      Saved resume
      <select name="resumeId" required value={id} onChange={(e) => set(e.target.value)}>
        <option value="">Choose a resume</option>
        {resumes.map((r) => (
          <option key={r._id} value={r._id}>
            {r.title} · v{r.version}
          </option>
        ))}
      </select>
    </label>
  ) : (
    <Link className="textlink" to="/resumes">
      Add a resume in Resume Manager
    </Link>
  );
}
export function Remove({ url, title, done }: { url: string; title: string; done?: () => void }) {
  const [open, set] = useState(false);
  const del = useAction(() => {
    set(false);
    done?.();
  });
  return (
    <>
      <button
        type="button"
        className="icon"
        aria-label={'Delete ' + title}
        onClick={() => set(true)}
      >
        <Trash2 />
      </button>
      {open && (
        <Modal title="Delete this item?" close={() => set(false)}>
          <p>
            “{title}” will be permanently deleted. Saved reports and messages are kept separately.
          </p>
          <Failure error={del.error} />
          <div className="inline">
            <button onClick={() => set(false)}>Cancel</button>
            <button
              className="danger"
              disabled={del.isPending}
              onClick={() => del.mutate({ url, method: 'delete' })}
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
