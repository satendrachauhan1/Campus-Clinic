import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import './InstallAppPrompt.css';

const DISMISSED_KEY = 'campus-clinic-install-dismissed';

function isRunningInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export default function InstallAppPrompt() {
  const [installEvent, setInstallEvent] = useState(null);
  const [visible, setVisible] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIos(ios);
    if (isRunningInstalled() || localStorage.getItem(DISMISSED_KEY) === '1') return undefined;

    if (ios) setVisible(true);
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallEvent(event);
      setVisible(true);
    };
    const onInstalled = () => {
      setVisible(false);
      setInstallEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, '1');
    setVisible(false);
  };

  const install = async () => {
    if (!installEvent) {
      setShowIosHelp(true);
      return;
    }
    try {
      await installEvent.prompt();
      await installEvent.userChoice;
    } catch {
      // The browser owns the prompt UI; keep the app usable if it is unavailable.
    } finally {
      setVisible(false);
      setInstallEvent(null);
    }
  };

  if (!visible) return null;
  return <aside className="install-app-prompt" aria-label="Install Campus Clinic">
    <button type="button" className="install-app-dismiss" aria-label="Dismiss install prompt" onClick={dismiss}><X size={16}/></button>
    <span className="install-app-icon"><Download size={19}/></span>
    <div className="install-app-copy"><strong>Use Campus Clinic like an app</strong><span>Install it for quick access from your home screen.</span></div>
    <button type="button" className="install-app-action" onClick={install}>{installEvent ? 'Install' : 'How to install'}</button>
    {showIosHelp && isIos && <div className="install-app-ios-help"><Share size={16}/><span>In Safari, tap <b>Share</b>, then choose <b>Add to Home Screen</b>.</span></div>}
  </aside>;
}
