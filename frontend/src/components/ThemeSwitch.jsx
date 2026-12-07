import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import './ThemeSwitch.css';

export default function ThemeSwitch({ className = '' }) {
  const { theme, setTheme } = useTheme();
  return (
    <div className={`theme-switch ${className}`} role="group" aria-label="Color theme">
      <button type="button" title="Light mode" aria-label="Light mode" className={theme === 'light' ? 'selected' : ''} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun size={15}/><span>Light</span></button>
      <button type="button" title="Dark mode" aria-label="Dark mode" className={theme === 'dark' ? 'selected' : ''} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon size={15}/><span>Dark</span></button>
    </div>
  );
}
