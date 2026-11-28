import { Link, Route, Routes } from "react-router";
import HomePage from "../pages/HomePage";

function NotFoundPage() {
  return (
    <main className="not-found-page">
      <div>
        <p className="not-found-brand">
          ElKrizKut
        </p>
        <h1 className="not-found-title">Página no encontrada</h1>
        <Link className="not-found-link" to="/">
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
