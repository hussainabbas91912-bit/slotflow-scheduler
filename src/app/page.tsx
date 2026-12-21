export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-6 py-24">
      <span className="badge w-fit">Design system preview</span>
      <h1 className="text-4xl font-bold">SlotFlow</h1>
      <p className="prose-justify text-muted">
        Warm cream background, white cards with crisp 1px borders, earthy ink text and an orange
        accent for primary actions, active time slots and focus states.
      </p>
      <div className="card flex flex-wrap gap-3 p-6">
        <button className="btn btn-primary">Primary</button>
        <button className="btn btn-secondary">Secondary</button>
        <button className="btn btn-ghost">Ghost</button>
        <button className="btn btn-danger">Danger</button>
      </div>
    </main>
  );
}
