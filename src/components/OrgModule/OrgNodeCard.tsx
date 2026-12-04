import React from 'react';
import { OrgNode } from '../../types/hris';
import { Language } from './translations';
import { useApp } from '../../context/AppContext';
import {
  Building2,
  MapPin,
  Briefcase,
  Users,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Layers,
  Crown,
  Globe2
} from 'lucide-react';

interface OrgNodeCardProps {
  node: OrgNode;
  lang: Language;
  isCollapsed: boolean;
  onToggleCollapse: (nodeId: string) => void;
  isSelected: boolean;
  onSelectNode: (node: OrgNode) => void;
  isInReportingPath: boolean;
  isSearchMatched: boolean;
}

export const OrgNodeCard: React.FC<OrgNodeCardProps> = ({
  node,
  lang,
  isCollapsed,
  onToggleCollapse,
  isSelected,
  onSelectNode,
  isInReportingPath,
  isSearchMatched
}) => {
  const { theme } = useApp();
  const isDark = theme === 'dark';
  const isArabic = lang === 'ar';
  const hasChildren = node.children && node.children.length > 0;
  const displayTitle = isArabic && node.title_ar ? node.title_ar : node.title;

  // Visual styling variants based on node type & theme (high-contrast readable typography)
  let badgeIcon = <Briefcase className={`w-4 h-4 ${isDark ? 'text-indigo-400' : 'text-indigo-700'}`} />;
  let cardBg = isDark
    ? 'bg-[#111827] border-white/15 text-white hover:border-white/30'
    : 'bg-white border-slate-300 text-slate-950 hover:border-slate-400';
  let headerColor = isDark ? 'text-white' : 'text-slate-950';
  let typeTag = isArabic ? 'منصب وظيفي' : 'Position';

  const isLebanonNode = 
    Boolean((node as any).is_lebanon) ||
    (node as any).country === 'Lebanon' ||
    (node as any).country === 'لبنان' ||
    node.manager_location_status === 'abroad' ||
    (Boolean(node.branch) && (node.branch.includes('لبنان') || node.branch.includes('بيروت') || node.branch.includes('Lebanon')));

  if (isLebanonNode) {
    badgeIcon = <Globe2 className={`w-4 h-4 ${isDark ? 'text-amber-400' : 'text-amber-700'}`} />;
    cardBg = isDark
      ? 'bg-[#111827] text-white border-2 border-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.4)] ring-2 ring-amber-400/80 hover:border-amber-300'
      : 'bg-amber-50/40 text-slate-950 border-2 border-amber-500 shadow-md ring-1 ring-amber-400/60 hover:border-amber-600';
    headerColor = isDark ? 'text-amber-100 font-bold' : 'text-slate-950 font-extrabold';
    typeTag = isArabic ? 'مكتب إقليمي (لبنان)' : 'Regional Office (Lebanon)';
  } else if (node.type === 'top_management') {
    badgeIcon = <Crown className={`w-4 h-4 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />;
    cardBg = isDark
      ? 'bg-[#111827] border-2 border-teal-500/70 text-white hover:border-teal-400 shadow-lg ring-1 ring-teal-400/30'
      : 'bg-white border-2 border-teal-600 text-slate-950 hover:border-teal-700 shadow-md ring-1 ring-teal-500/20';
    headerColor = isDark ? 'text-white font-extrabold' : 'text-slate-950 font-extrabold';
    typeTag = isArabic ? 'الإدارة العليا' : 'Top Management';
  } else if (node.type === 'department') {
    badgeIcon = <Building2 className={`w-4 h-4 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />;
    const isAbroad = node.manager_location_status === 'abroad';
    const borderGlow = isDark
      ? (isAbroad
          ? 'border-orange-500/80 shadow-[0_0_15px_rgba(249,115,22,0.3)] ring-1 ring-orange-400/50'
          : 'border-emerald-500/80 shadow-[0_0_15px_rgba(16,185,129,0.3)] ring-1 ring-emerald-400/50')
      : (isAbroad
          ? 'border-2 border-orange-500 shadow-sm'
          : 'border-2 border-emerald-600 shadow-sm');

    cardBg = isDark
      ? `bg-[#111827] text-white ${borderGlow} hover:border-white/30`
      : `bg-white text-slate-950 ${borderGlow} hover:border-teal-700`;
    headerColor = isDark ? 'text-white font-bold' : 'text-slate-950 font-extrabold';
    typeTag = isArabic ? 'قسم' : 'Department';
  } else if (node.type === 'offices') {
    badgeIcon = <MapPin className={`w-4 h-4 ${isDark ? 'text-cyan-400' : 'text-cyan-700'}`} />;
    cardBg = isDark
      ? 'bg-[#0c1017] border-cyan-500/40 text-white hover:border-cyan-400/60 shadow-md'
      : 'bg-cyan-50/40 border-2 border-cyan-600 text-slate-950 hover:border-cyan-700 shadow-sm';
    headerColor = isDark ? 'text-cyan-100 font-bold' : 'text-slate-950 font-extrabold';
    typeTag = isArabic ? 'الفروع والمكاتب' : 'Consolidated Offices';
  } else {
    // Position
    badgeIcon = <Briefcase className={`w-4 h-4 ${isDark ? 'text-indigo-400' : 'text-indigo-700'}`} />;
    cardBg = isDark
      ? 'bg-[#111827] border-white/15 text-white hover:border-indigo-400/50 shadow-sm'
      : 'bg-white border-slate-300 text-slate-950 hover:border-indigo-500 shadow-sm';
    headerColor = isDark ? 'text-slate-100 font-bold' : 'text-slate-900 font-bold';
    typeTag = isArabic ? 'منصب وظيفي' : 'Position';
  }

  // Ring and highlight logic
  let ringClasses = '';
  if (isSelected) {
    ringClasses = 'ring-2 ring-teal-400 shadow-xl shadow-teal-500/25';
  } else if (isSearchMatched) {
    ringClasses = 'ring-2 ring-amber-400 shadow-lg shadow-amber-500/30 animate-pulse';
  } else if (isInReportingPath) {
    ringClasses = 'ring-2 ring-emerald-400/90 shadow-lg shadow-emerald-500/25';
  }

  const hasWarning = node.metadata?.has_circular_reference || node.metadata?.missing_supervisor;
  const hideTypeTag = node.type === 'department' || node.type === 'position';
  const hasTopBadges =
    isLebanonNode ||
    (!isLebanonNode && node.type === 'department' && node.manager_location_status === 'abroad') ||
    node.type === 'offices';
  const showHeaderRow = !hideTypeTag || hasTopBadges;

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onSelectNode(node);
      }}
      className={`relative w-[280px] rounded-2xl border p-3 shadow-lg transition-all duration-200 cursor-pointer ${cardBg} ${ringClasses} select-none backdrop-blur-md`}
    >
      {/* Warning ribbon if integrity issue */}
      {hasWarning && (
        <div
          title={node.metadata?.has_circular_reference ? (isArabic ? 'حلقة إشراف دائرية' : 'Circular loop detected') : (isArabic ? 'مشرف غير موجود' : 'Missing supervisor reference')}
          className="absolute -top-2.5 -right-2.5 bg-rose-500 text-white p-1 rounded-full shadow-lg animate-bounce z-10"
        >
          <AlertTriangle className="w-4 h-4" />
        </div>
      )}

      {/* Header bar: shown only when typeTag is kept (Top Management / Offices) or when a location/branch badge exists */}
      {showHeaderRow && (
        <div className="flex items-center justify-between text-xs mb-1.5">
          {!hideTypeTag ? (
            <div className="flex items-center gap-1.5 opacity-95">
              {badgeIcon}
              <span className={`font-extrabold tracking-wide uppercase text-[11px] ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{typeTag}</span>
            </div>
          ) : (
            <div className="flex items-center opacity-90">{badgeIcon}</div>
          )}
          {isLebanonNode && (
            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border shadow-xs ${
              isDark ? 'bg-amber-500/20 text-amber-300 border-amber-500/50' : 'bg-amber-100 text-amber-900 border-amber-400'
            }`}>
              <span>🇱🇧</span>
              <span>{isArabic ? 'بيروت - لبنان' : 'Beirut - Lebanon'}</span>
            </span>
          )}
          {!isLebanonNode && node.type === 'department' && node.manager_location_status === 'abroad' && (
            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
              isDark ? 'bg-orange-500/20 text-orange-400 border-orange-500/30' : 'bg-orange-100 text-orange-900 border-orange-400'
            }`}>
              <Globe2 className="w-3 h-3" />
              {isArabic ? 'بالخارج' : 'Abroad'}
            </span>
          )}
          {node.type === 'offices' && (
            <span className={`inline-flex items-center gap-1 text-[11px] font-bold border px-2 py-0.5 rounded-md ${
              isDark ? 'text-cyan-400 bg-cyan-950/60 border-cyan-500/30' : 'text-cyan-900 bg-cyan-100 border-cyan-400'
            }`}>
              <Layers className="w-3 h-3" />
              {node.metadata?.offices_count || 1} {isArabic ? 'فروع' : 'Branches'}
            </span>
          )}
        </div>
      )}

      {/* Main Title */}
      <div className="flex items-start gap-2">
        {!showHeaderRow && (
          <div className="mt-1 shrink-0 opacity-90">{badgeIcon}</div>
        )}
        <h3 className={`text-[17px] font-extrabold leading-tight line-clamp-2 ${headerColor}`}>
          {displayTitle}
        </h3>
      </div>

      {/* Subtitle / Details */}
      {node.type === 'top_management' && node.subtitle && (
        <p className={`mt-1 text-[13px] font-bold line-clamp-1 ${isDark ? 'text-teal-300' : 'text-teal-800'}`}>
          {node.subtitle}
        </p>
      )}

      {node.type === 'department' && (() => {
        const hodDisplay = isArabic
          ? (node.metadata?.hod_name || node.metadata?.manager_name || '')
          : ((node.metadata as any)?.hod_name_en || (node.metadata as any)?.manager_name_en || node.metadata?.hod_name || node.metadata?.manager_name || '');
        if (!hodDisplay) return null;
        return (
          <p className={`mt-1.5 text-[14px] font-bold leading-snug line-clamp-1 ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
            {hodDisplay}
          </p>
        );
      })()}

      {node.type === 'offices' && (
        <p className={`mt-1 text-[12px] font-semibold line-clamp-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
          {isArabic ? 'تجميع لكافة الفروع والمكاتب التابعة للقسم' : 'Aggregating all department physical offices'}
        </p>
      )}

      {/* Direct reporting indicator (e.g. منسق الائتمان يتبع لقسم الائتمان مباشرة) */}
      {node.metadata?.reports_to_ar && (
        <div className={`mt-1.5 flex items-center gap-1.5 text-[11px] font-bold border px-2 py-0.5 rounded-md w-fit ${
          isDark ? 'text-teal-300 bg-teal-950/60 border-teal-500/30' : 'text-teal-900 bg-teal-50 border-teal-400'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${isDark ? 'bg-teal-400' : 'bg-teal-600'}`}></span>
          <span>{isArabic ? node.metadata.reports_to_ar : (node.metadata.reports_to || 'Direct Reporting')}</span>
        </div>
      )}

      {/* Employee count badge */}
      <div className={`mt-2.5 pt-2 border-t flex items-center justify-between ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
        <div className={`flex items-center gap-1.5 font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
          <Users className={`w-4 h-4 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
          <span className="text-[13px]">{isArabic ? 'الموظفون:' : 'Employees:'}</span>
          <span className={`font-extrabold border px-2.5 py-0.5 rounded-lg text-[14px] font-mono ${
            isDark ? 'text-teal-300 bg-[#0a0c10] border-white/15' : 'text-teal-900 bg-teal-50 border-teal-300'
          }`}>
            {node.employee_count ?? 0}
          </span>
        </div>

        {/* Expand / Collapse toggle if has children */}
        {hasChildren && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(node.id);
            }}
            className={`flex items-center gap-1 text-[13px] font-bold border px-2 py-1 rounded-lg transition-colors cursor-pointer ${
              isDark
                ? 'text-slate-100 hover:text-white bg-white/5 hover:bg-white/10 border-white/15'
                : 'text-slate-800 hover:text-slate-950 bg-slate-100 hover:bg-slate-200 border-slate-300'
            }`}
            title={isCollapsed ? (isArabic ? 'توسيع التفرع' : 'Expand branch') : (isArabic ? 'طي التفرع' : 'Collapse branch')}
          >
            {isCollapsed ? (
              <>
                <span className="font-mono">+{node.children.length}</span>
                <ChevronRight className={`w-4 h-4 ${isArabic ? 'rotate-180' : ''}`} />
              </>
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
};
