export default function SignOut({ label = 'Sign out' }: { label?: string }) {
  return (
    <form action="/auth/signout" method="post" style={{ display: 'inline' }}>
      <button type="submit" style={{ background: 'none', border: 'none', color: 'var(--accent)', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit', fontSize: 'inherit', padding: 0 }}>
        {label}
      </button>
    </form>
  )
}
