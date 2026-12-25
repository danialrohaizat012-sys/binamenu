"use client";
export default function ConfirmDelete({message}: {message: string}) {
  return <button type="submit" className="btn-danger" onClick={event => {
    if (!window.confirm(message)) event.preventDefault();
  }}>Padam</button>;
}
