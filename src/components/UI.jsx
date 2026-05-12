import { X } from "lucide-react";

export function Card({ title, subtitle, children, right }) {
  return (
    <div className="card">
      <div className="card-head">
        <div>
          {title && <h3>{title}</h3>}
          {subtitle && <p>{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

export function Stat({ label, value, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <div>
        <p>{label}</p>
        <h2>{value}</h2>
      </div>
    </div>
  );
}

export function Badge({ children, type = "" }) {
  return <span className={`badge ${type}`}>{children}</span>;
}

export function ErrorBox({ message }) {
  if (!message) return null;
  return <div className="error-box">{message}</div>;
}

export function SuccessBox({ message }) {
  if (!message) return null;
  return <div className="success-box">{message}</div>;
}

export function Empty({ text = "Aucune donnée disponible." }) {
  return <div className="empty">{text}</div>;
}

export function Modal({ open, title, subtitle, onClose, children }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose}><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
