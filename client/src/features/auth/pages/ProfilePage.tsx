import toast from 'react-hot-toast';
import type { IUser } from 'shared';
import { useAuthStore } from '@/store/authStore';
import { formValues, useAction } from '@/lib/data';
import { Failure, Pending, Theme } from '@/components/ui/Controls';
import { useState } from 'react';
export default function ProfilePage() {
  const { user, setUser, isDarkMode } = useAuthStore();
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const save = useAction<IUser>((user) => {
    setUser(user);
    toast.success('Profile saved');
  });
  return (
    <div className="stack narrow">
      <h2>Personal settings</h2>
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ url: '/auth/profile', method: 'put', body: formValues(e.currentTarget) });
        }}
      >
        <label>
          Name
          <input name="name" required minLength={2} maxLength={50} defaultValue={user?.name} />
        </label>
        <label>
          Email
          <input type="email" readOnly value={user?.email} />
        </label>
        <label>
          Avatar URL
          <input
            type="url"
            placeholder="https://"
            name="avatar"
            value={avatar}
            onChange={(e) => setAvatar(e.target.value)}
          />
        </label>
        <div className="inline">
          <button
            type="button"
            onClick={() =>
              setAvatar('https://api.dicebear.com/9.x/initials/svg?seed=' + crypto.randomUUID())
            }
          >
            Generate avatar
          </button>
          {avatar && (
            <button type="button" onClick={() => setAvatar('')}>
              Use initials
            </button>
          )}
        </div>
        <Failure error={save.error} />
        <Pending busy={save.isPending}>Save changes</Pending>
      </form>
      <section className="card row">
        <h3>{isDarkMode ? 'Dark' : 'Light'} mode</h3>
        <Theme />
      </section>
    </div>
  );
}
