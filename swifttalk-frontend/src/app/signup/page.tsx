'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import AuthLayout from '@/components/layout/AuthLayout';
import countryCodes from '@/data/countryCodes.json';
import api from '@/lib/axios';
import { errorMessage, saveSession } from '@/lib/session';

export default function SignupPage() {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    countryCode: '+91',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setReady(true), []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/signup', {
        username: formData.username,
        email: formData.email,
        password: formData.password,
        phoneNumber: `${formData.countryCode}${formData.phone}`,
      });
      saveSession(data);
      window.location.assign('/chat');
    } catch (err) {
      setError(errorMessage(err, 'Signup failed. Please try again.'));
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="auth-heading">Create an account</h1>
      <form method="post" onSubmit={handleSubmit} className="auth-form">
        <label className="auth-label">
          Username
          <input name="username" autoComplete="username" value={formData.username} onChange={handleChange} required />
        </label>
        <label className="auth-label">
          Email
          <input type="email" name="email" autoComplete="email" value={formData.email} onChange={handleChange} required />
        </label>
        <div className="auth-phone">
          <label className="auth-label">
            Country code
            <select name="countryCode" autoComplete="tel-country-code" value={formData.countryCode} onChange={handleChange}>
              {countryCodes.map((country) => (
                <option key={country.name} value={country.code}>{country.name} ({country.code})</option>
              ))}
            </select>
          </label>
          <label className="auth-label">
            Phone number
            <input type="tel" name="phone" autoComplete="tel-national" value={formData.phone} onChange={handleChange} required />
          </label>
        </div>
        {[
          { name: 'password', label: 'Password', visible: showPassword, toggle: setShowPassword },
          { name: 'confirmPassword', label: 'Confirm password', visible: showConfirm, toggle: setShowConfirm },
        ].map(({ name, label, visible, toggle }) => (
          <div key={name} className="auth-password">
            <label className="auth-label">
              {label}
              <input name={name} type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={6}
                value={name === 'password' ? formData.password : formData.confirmPassword} onChange={handleChange} required />
            </label>
            <button type="button" className="auth-reveal" aria-label={visible ? 'Hide ' + label.toLowerCase() : 'Show ' + label.toLowerCase()} onClick={() => toggle(!visible)}>
              {visible ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        ))}
        {error && <p role="alert" className="auth-error">{error}</p>}
        <button className="auth-primary" type="submit" disabled={!ready || busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="auth-footer">Already have an account? <Link href="/login">Log in</Link></p>
    </AuthLayout>
  );
}
