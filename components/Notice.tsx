export default function Notice({ error, success }: { error?: string; success?: string }) {
  if (error) return <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>;
  if (success) return <p role="status" className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{success}</p>;
  return null;
}
