import { useState, useSyncExternalStore } from "react";
import { installState, promptInstall, subscribeInstall } from "../install";

const useInstall = () => useSyncExternalStore(subscribeInstall, installState, () => "unavailable" as const);

/** Small header button, shown only when the browser is ready to install the app. */
export function InstallButton() {
  const st = useInstall();
  if (st !== "promptable") return null;
  return <button className="btn install-btn" onClick={() => void promptInstall()}>Install app</button>;
}

/** Card on the home screen explaining the offline app and how to add it. */
export function InstallCard() {
  const st = useInstall();
  const [help, setHelp] = useState(false);
  if (st === "installed") return <p className="card fine install-card" role="status">Blueprint is installed on this device and works without a connection.</p>;
  return (
    <section className="card install-card" aria-label="Install Blueprint">
      <div className="grow">
        <h3>Use it offline</h3>
        <p className="fine">Blueprint needs no account and sends nothing anywhere. Install it to open it from your home screen or desktop and keep working without a connection.</p>
        {st === "ios" && <p className="fine">On iPhone or iPad: tap the Share button in Safari, then "Add to Home Screen".</p>}
        {st === "unavailable" && help && <p className="fine">Look for an install icon in the address bar, or open the browser menu and choose "Install" or "Add to Home Screen". Some browsers only offer this on the live website, not on a local copy.</p>}
      </div>
      {st === "promptable" && <button className="btn primary" onClick={() => void promptInstall()}>Install app</button>}
      {st === "unavailable" && <button className="btn" onClick={() => setHelp((v) => !v)} aria-expanded={help}>How to install</button>}
    </section>
  );
}
