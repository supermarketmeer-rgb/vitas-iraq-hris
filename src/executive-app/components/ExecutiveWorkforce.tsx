import React from 'react';
import { useExecutiveContext } from '../context/ExecutiveContext';
import { getTelHref, getWhatsAppHref } from '../../utils/phoneCountryCode';
import { 
  Users, 
  UserCheck, 
  Award, 
  Briefcase, 
  PieChart, 
  TrendingUp, 
  ShieldCheck, 
  Mail, 
  PhoneCall,
  MessageSquare,
  GraduationCap
} from 'lucide-react';

export const ExecutiveWorkforce: React.FC = () => {
  const { kpis, departments, executiveTeam, workforceStats, theme, language, t } = useExecutiveContext();
  const isDark = theme === 'dark';
  const isAr = language === 'ar';

  return (
    <div className="p-3.5 space-y-4 pb-20 animate-in fade-in duration-300">
      {/* Title */}
      <div>
        <h2 className="text-base font-bold text-white dark:text-white light:text-slate-900" style={{ color: isDark ? '#ffffff' : '#0f172a' }}>
          {t('القوى العاملة والهيكل الإداري', 'Workforce & Leadership Analytics')}
        </h2>
        <p className="text-xs text-slate-400">
          {t('التوزيع الديموغرافي، قيادات الإدارات، وكفاءة رأس المال البشري', 'Demographics, department leadership & human capital metrics')}
        </p>
      </div>

      {/* Top Diversity & Compliance Metrics */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="text-[10px] text-slate-400">{t('نسبة التوطين', 'Nationalization')}</div>
          <div className="text-base font-bold text-teal-400 mt-0.5">{workforceStats.nationalizationPct}%</div>
          <div className="text-[9px] text-slate-400 mt-0.5">{t('كوادر عراقية', 'Iraqi Nationals')}</div>
        </div>

        <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="text-[10px] text-slate-400">{t('العنصر النسائي', 'Female Ratio')}</div>
          <div className="text-base font-bold text-amber-400 mt-0.5">{workforceStats.femalePct}%</div>
          <div className="text-[9px] text-slate-400 mt-0.5">{t(`${workforceStats.femaleCount} موظفة`, `${workforceStats.femaleCount} females`)}</div>
        </div>

        <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="text-[10px] text-slate-400">{t('العقود الدائمية', 'Permanent')}</div>
          <div className="text-base font-bold text-emerald-400 mt-0.5">{workforceStats.permanentPct}%</div>
          <div className="text-[9px] text-slate-400 mt-0.5">{t('استقرار وظيفي', 'High Retention')}</div>
        </div>
      </div>

      {/* Department Breakdown */}
      <div className={`p-4 rounded-2xl border space-y-3 ${
        isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-white dark:text-white light:text-slate-900 flex items-center gap-1.5" style={{ color: isDark ? '#ffffff' : '#0f172a' }}>
            <PieChart className="w-4 h-4 text-amber-500" />
            <span>{t('توزيع الكادر حسب القطاعات التشغيلية', 'Staff by Operational Directorate')}</span>
          </h3>
          <span className="text-[10px] text-slate-400 font-mono">{kpis.totalStaff.toLocaleString()} {t('موظف', 'total')}</span>
        </div>

        <div className="space-y-2.5">
          {departments.map((dept, i) => (
            <div key={i} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-200 dark:text-slate-200 light:text-slate-800 font-medium truncate max-w-[210px]" style={{ color: isDark ? '#e2e8f0' : '#1e293b' }}>
                  {isAr ? dept.nameAr : dept.nameEn}
                </span>
                <span className="font-bold text-white dark:text-white light:text-slate-900 font-mono" style={{ color: isDark ? '#ffffff' : '#0f172a' }}>
                  {dept.count} <span className="text-[10px] text-slate-400 font-normal">({dept.pct}%)</span>
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div 
                  className={`h-full rounded-full ${dept.color}`} 
                  style={{ width: `${dept.pct}%` }} 
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Executive Leadership Contacts */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold text-white dark:text-white light:text-slate-900 flex items-center gap-1.5" style={{ color: isDark ? '#ffffff' : '#0f172a' }}>
          <Briefcase className="w-4 h-4 text-teal-400" />
          <span>{t('فريق القيادة التنفيذية المباشر', 'Executive Leadership Team')}</span>
        </h3>

        <div className="space-y-2">
          {executiveTeam.map((exec, idx) => (
            <div
              key={idx}
              className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}
            >
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-white dark:text-white light:text-slate-900 truncate" style={{ color: isDark ? '#ffffff' : '#0f172a' }}>
                  {isAr ? exec.nameAr : exec.nameEn}
                </h4>
                <p className="text-[10px] text-amber-400 truncate mt-0.5">
                  {isAr ? exec.roleAr : exec.roleEn}
                </p>
                <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                  <span>{exec.status}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {exec.phone && (
                  <>
                    <a
                      href={getTelHref(exec.phone, exec.nationality)}
                      className="p-2 rounded-xl bg-teal-600/20 hover:bg-teal-600/30 text-teal-400 border border-teal-500/30"
                      title={t('اتصال هاتفي', 'Phone Call')}
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={getWhatsAppHref(exec.phone, exec.nationality)}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30"
                      title="WhatsApp"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </a>
                  </>
                )}
                {exec.email && (
                  <a
                    href={`mailto:${exec.email}`}
                    className="p-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 text-amber-400 border border-amber-500/30"
                    title={t('إرسال بريد إلكتروني', 'Send Email')}
                  >
                    <Mail className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
