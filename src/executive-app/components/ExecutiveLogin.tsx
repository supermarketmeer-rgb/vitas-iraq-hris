import React, { useState } from 'react';
import { useExecutiveContext } from '../context/ExecutiveContext';
import { 
  ShieldCheck, 
  Lock, 
  User, 
  Globe, 
  Moon, 
  Sun, 
  ArrowRight,
  Zap,
  Building2,
  X
} from 'lucide-react';
import vitasLogo from '../../../assets/VitasLogo.jpeg';

export const ExecutiveLogin: React.FC = () => {
  const { loginAsGeneralManager, generalManagers, theme, toggleTheme, language, toggleLanguage, t } = useExecutiveContext();
  const isDark = theme === 'dark';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password.trim()) {
      setError(t('يرجى إدخال المعرف القيادي وكلمة المرور', 'Please enter your badge/email and password'));
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch('/api/executive/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password: password.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.employee) {
        setError(data.error || t('بيانات الدخول غير صحيحة', 'Invalid credentials'));
        setIsLoading(false);
        return;
      }
      const emp = data.employee;
      const isHrMgr = Boolean(data.isHrManager || emp.isHrManager || String(emp.role || '').toLowerCase().includes('hr manager'));
      loginAsGeneralManager({
        id: emp.id || emp.employee_id || 'exec-gm',
        employeeId: emp.employee_id || emp.id || '',
        badgeNo: emp.badge_no || emp.employee_id || emp.username || 'GM',
        username: emp.username || emp.badge_no || '',
        fullNameAr: emp.full_name_ar || emp.full_name_en || 'المدير العام',
        fullNameEn: emp.full_name_en || emp.full_name_ar || 'General Manager',
        role: isHrMgr ? 'HR Manager' : (emp.position || 'General Manager'),
        titleAr: isHrMgr ? 'مدير الموارد البشرية (فرع لبنان)' : (emp.position || 'المدير العام'),
        titleEn: isHrMgr ? 'HR Manager (Lebanon Branch)' : (emp.position_en || emp.position || 'General Manager'),
        organizationAr: isHrMgr ? 'فيتاس العراق — فرع لبنان (الموارد البشرية)' : 'شركة فيتاس العراق للتمويل الأصغر',
        organizationEn: isHrMgr ? 'VITAS Iraq — Lebanon Branch (HR)' : 'VITAS Iraq Microfinance',
        avatar: emp.photo_url || emp.photo || emp.avatar || '',
        photoUrl: emp.photo_url || emp.photo || emp.avatar || '',
        email: emp.email || '',
        phone: emp.phone || '',
        isHrManager: isHrMgr
      });
    } catch {
      setError(t('تعذر الاتصال بالخادم، يرجى المحاولة مجدداً', 'Could not reach server, please try again'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`min-h-screen w-full flex flex-col justify-between p-6 transition-colors ${
      isDark ? 'bg-[#070b14] text-white' : 'bg-slate-100 text-slate-900'
    }`}>
      {/* Top Controls Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
          <span className="text-[10px] font-mono font-bold tracking-widest text-amber-500 uppercase">
            EXECUTIVE SUITE
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleLanguage}
            className="p-1.5 rounded-xl border border-slate-700 bg-slate-800/60 text-slate-300 text-xs font-bold flex items-center gap-1"
          >
            <Globe className="w-3.5 h-3.5 text-amber-500" />
            <span>{language === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-xl border border-slate-700 bg-slate-800/60 text-amber-400"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Login Card */}
      <div className="w-full max-w-sm mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="w-20 h-20 mx-auto rounded-3xl overflow-hidden p-1 bg-gradient-to-tr from-amber-600 via-amber-500 to-teal-400 shadow-xl">
            <img src={vitasLogo} alt="VITAS Iraq" className="w-full h-full object-cover rounded-2xl" />
          </div>

          <div>
            <h1 className="text-lg font-bold text-white dark:text-white light:text-slate-900" style={{ color: isDark ? '#ffffff' : '#0f172a' }}>
              {t('تطبيق المدير العام والقيادة التنفيذية', 'General Manager & Executive Suite')}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {t('شركة فيتاس العراق للتمويل الأصغر', 'VITAS Iraq Microfinance')}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs text-center font-bold">
            {error}
          </div>
        )}

        {/* Traditional Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
              {t('البريد التنفيذي أو رقم البادج', 'Executive Email / Badge ID')}
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder={t('مثال: V25 أو البريد الرسمي', 'e.g. V25 or official email')}
                className={`w-full ps-9 pe-3 py-2.5 rounded-xl border outline-none text-xs font-semibold ${
                  isDark
                    ? 'bg-slate-900 border-slate-700 text-white focus:border-amber-500'
                    : 'bg-white border-slate-300 text-slate-900 focus:border-teal-600'
                }`}
              />
            </div>
          </div>

          <div>
            <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
              {t('كلمة المرور', 'Password')}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full ps-9 pe-3 py-2.5 rounded-xl border outline-none text-xs font-semibold ${
                  isDark
                    ? 'bg-slate-900 border-slate-700 text-white focus:border-amber-500'
                    : 'bg-white border-slate-300 text-slate-900 focus:border-teal-600'
                }`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-[0.99] text-white font-bold text-xs shadow-lg shadow-teal-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isLoading ? t('جاري التحقق...', 'Authenticating...') : t('تسجيل الدخول', 'Sign In')}</span>
          </button>
        </form>
      </div>

      {/* Footer Info */}
      <div className="text-center text-[10px] text-slate-500 space-y-1">
        <p>VITAS Iraq HRMS • Executive Command Suite v2.4</p>
        <p>{t('نظام آمن ومشفر بأعلى معايير الحوكمة المصرفية', 'Secured with high-standard banking governance protocols')}</p>
      </div>
    </div>
  );
};
