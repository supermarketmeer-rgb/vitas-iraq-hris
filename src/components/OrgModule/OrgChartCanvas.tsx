import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { OrgNode } from '../../types/hris';
import { Language } from './translations';
import { OrgNodeCard } from './OrgNodeCard';
import { DiagramToolbar } from './DiagramToolbar';
import { NodeDetailsDrawer } from './NodeDetailsDrawer';
import { ExportDiagramModal, ExportFormatType } from './ExportDiagramModal';
import {
  captureDiagramImage,
  downloadAsPdf,
  downloadAsPng,
  downloadAsJson,
  downloadAsVisioVsdx,
  downloadAsVisioVdx,
  downloadAsVisioCsv
} from './exportDiagram';
import { Loader2 } from 'lucide-react';

interface OrgChartCanvasProps {
  rootNode: OrgNode;
  lang: Language;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  onRefresh: () => void;
}

interface LayoutChild {
  layout: LayoutNode;
  relX: number;
  relY: number;
  isVerticalChild: boolean;
  isDirectChain: boolean;
}

interface LayoutNode {
  node: OrgNode;
  width: number;
  height: number;
  cardX: number;
  cardY: number;
  children: LayoutChild[];
}

interface FlatNode {
  node: OrgNode;
  absX: number;
  absY: number;
  parentAbsX?: number;
  parentAbsY?: number;
  isVerticalChild?: boolean;
  isDirectChain?: boolean;
  spineAbsX?: number;
}

interface GMConnectorData {
  x1: number;
  x2: number;
  y: number;
  midX: number;
  busY: number;
}

const CARD_WIDTH = 280;
const CARD_HEIGHT = 145;
const HORIZONTAL_GAP = 22;
const VERTICAL_GAP = 48;
const VERTICAL_STACK_GAP = 16;
const SPINE_OFFSET = 22;

export const OrgChartCanvas: React.FC<OrgChartCanvasProps> = ({
  rootNode,
  lang,
  statusFilter,
  onStatusFilterChange,
  onRefresh
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasContentRef = useRef<HTMLDivElement>(null);

  // Canvas viewport transform
  const [zoom, setZoom] = useState<number>(0.85);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 75 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Collapse state: set of node IDs that are collapsed
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(new Set());

  // A4 Landscape Compact Print Mode (wraps each GM's departments into 2 balanced rows for crisp A4 readability)
  const [isA4CompactMode, setIsA4CompactMode] = useState<boolean>(false);

  // Selection & Reporting path
  const [selectedNode, setSelectedNode] = useState<OrgNode | null>(null);

  // Search
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Export state
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Find all ancestor IDs for reporting path
  const reportingPathNodeIds = useMemo(() => {
    if (!selectedNode) return new Set<string>();

    const pathIds = new Set<string>();
    pathIds.add(selectedNode.id);

    // Helper to find path to selected node (dynamically linking each department to its responsible GM)
    const coManagersList: any[] = Array.isArray((rootNode as any).co_managers) ? (rootNode as any).co_managers : [];
    const isTargetAGm = coManagersList.some(gm => gm.id === selectedNode.id) || selectedNode.id === 'gm-1' || selectedNode.id === 'gm-2';

    function findPath(current: OrgNode, targetId: string, currentPath: string[]): boolean {
      if (current.id === targetId) {
        currentPath.forEach(id => pathIds.add(id));
        pathIds.add(targetId);
        // If this node (or its ancestor department) belongs to a specific GM, highlight that GM
        const mgId = (current as any)?.metadata?.mg_id;
        if (mgId) pathIds.add(mgId);
        return true;
      }
      for (const child of current.children) {
        const nextPath = [...currentPath, current.id];
        if ((child as any)?.metadata?.mg_id) nextPath.push((child as any).metadata.mg_id);
        if (findPath(child, targetId, nextPath)) {
          return true;
        }
      }
      return false;
    }

    if (isTargetAGm) {
      pathIds.add(selectedNode.id);
      // Highlight all departments & descendants belonging to this GM
      for (const dept of rootNode.children) {
        if ((dept as any)?.metadata?.mg_id === selectedNode.id) {
          pathIds.add(dept.id);
          const addSub = (n: OrgNode) => {
            for (const c of n.children) {
              pathIds.add(c.id);
              addSub(c);
            }
          };
          addSub(dept);
        }
      }
      return pathIds;
    }

    findPath(rootNode, selectedNode.id, []);

    // Also include direct and indirect children of selected node
    function addDescendants(node: OrgNode) {
      for (const child of node.children) {
        pathIds.add(child.id);
        addDescendants(child);
      }
    }
    addDescendants(selectedNode);

    return pathIds;
  }, [selectedNode, rootNode]);

  // Search match ids
  const searchMatchedNodeIds = useMemo(() => {
    if (!searchTerm.trim()) return new Set<string>();
    const term = searchTerm.toLowerCase().trim();
    const matches = new Set<string>();

    function searchTree(node: OrgNode) {
      const matchTitle = node.title.toLowerCase().includes(term);
      const matchTitleAr = node.title_ar?.toLowerCase().includes(term);
      const matchDept = node.department_name?.toLowerCase().includes(term);
      const matchEmps = node.metadata?.employees?.some(e =>
        e.name.toLowerCase().includes(term) ||
        e.raw_title.toLowerCase().includes(term) ||
        e.employee_number.toLowerCase().includes(term)
      );

      if (matchTitle || matchTitleAr || matchDept || matchEmps) {
        matches.add(node.id);
      }
      for (const child of node.children) {
        searchTree(child);
      }
    }

    searchTree(rootNode);
    return matches;
  }, [searchTerm, rootNode]);

  // Auto-expand ancestors when searching
  useEffect(() => {
    if (searchMatchedNodeIds.size > 0) {
      const ancestorsToExpand = new Set<string>();

      function checkAndExpand(node: OrgNode): boolean {
        let hasMatchedDescendant = searchMatchedNodeIds.has(node.id);
        for (const child of node.children) {
          if (checkAndExpand(child)) {
            hasMatchedDescendant = true;
          }
        }
        if (hasMatchedDescendant) {
          ancestorsToExpand.add(node.id);
        }
        return hasMatchedDescendant;
      }

      checkAndExpand(rootNode);

      setCollapsedNodes(prev => {
        const next = new Set(prev);
        ancestorsToExpand.forEach(id => next.delete(id));
        return next;
      });
    }
  }, [searchMatchedNodeIds, rootNode]);

  // Layout calculation for A4 Landscape columnar hierarchy:
  // - Top Management / General Managers: children (Departments) sit horizontally on the exact same row.
  // - Departments and subordinate nodes: children cascade vertically in compact columns.
  // - Office (مكتب): places Branch Manager (Admin wing) and Credit Coordinator (Field wing) side-by-side as parallel wings.
  const layoutTree = useMemo(() => {
    // Recursive layout computation
    function computeLayout(node: OrgNode): LayoutNode {
      const isCollapsed = collapsedNodes.has(node.id);
      const visibleChildren = isCollapsed ? [] : node.children;

      if (!visibleChildren || visibleChildren.length === 0) {
        return {
          node,
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          cardX: 0,
          cardY: 0,
          children: []
        };
      }

      // Root level (General Managers) places departments horizontally on the same line.
      // Office node places its 2 wings (Branch Manager & Credit Coordinator) horizontally side by side.
      // Branch Manager (Office staff cards ONLY) distributes its cards across 2 balanced horizontal rows for A4 Landscape!
      const isOfficeTwoRowGrid = node.id === 'pos-branch-manager' && visibleChildren.length > 2;
      if (isOfficeTwoRowGrid) {
        const layoutChildren = visibleChildren.map(computeLayout);
        const row1Count = Math.ceil(layoutChildren.length / 2);
        const row1 = layoutChildren.slice(0, row1Count);
        const row2 = layoutChildren.slice(row1Count);

        const row1W = row1.reduce((acc, c) => acc + c.width, 0) + Math.max(0, row1.length - 1) * HORIZONTAL_GAP;
        const row2W = row2.reduce((acc, c) => acc + c.width, 0) + Math.max(0, row2.length - 1) * HORIZONTAL_GAP;
        const myWidth = Math.max(CARD_WIDTH, row1W, row2W);
        const myCardX = (myWidth - CARD_WIDTH) / 2;

        const row1Y = CARD_HEIGHT + 40;
        const row1MaxH = row1.reduce((m, c) => Math.max(m, c.height), 0);
        const ROW_GAP = 42;
        const row2Y = row1Y + row1MaxH + ROW_GAP;
        const row2MaxH = row2.reduce((m, c) => Math.max(m, c.height), 0);

        const childrenWithOffsets: LayoutChild[] = [];

        let rx1 = (myWidth - row1W) / 2;
        for (const c of row1) {
          childrenWithOffsets.push({
            layout: c,
            relX: rx1,
            relY: row1Y,
            isVerticalChild: false,
            isDirectChain: false
          });
          rx1 += c.width + HORIZONTAL_GAP;
        }

        let rx2 = (myWidth - row2W) / 2;
        for (const c of row2) {
          childrenWithOffsets.push({
            layout: c,
            relX: rx2,
            relY: row2Y,
            isVerticalChild: false,
            isDirectChain: false
          });
          rx2 += c.width + HORIZONTAL_GAP;
        }

        const myHeight = row2.length > 0 ? (row2Y + row2MaxH) : (row1Y + row1MaxH);
        return {
          node,
          width: myWidth,
          height: myHeight,
          cardX: myCardX,
          cardY: 0,
          children: childrenWithOffsets
        };
      }

      const isHorizontal =
        node.type === 'top_management' ||
        (node.type === 'offices' && visibleChildren.length > 1);

      if (isHorizontal) {
        const layoutChildren = visibleChildren.map(computeLayout);

        // In A4 Landscape Compact Mode for top_management: wrap each GM's departments into 2 balanced rows
        // so the total diagram width drops nearly in half (~1.5:1 aspect ratio) for crisp A4 Landscape printing!
        if (node.type === 'top_management' && isA4CompactMode && layoutChildren.length > 6) {
          const GM_GROUP_GAP = 80;
          const ROW_GAP = 56;
          const childStartY = CARD_HEIGHT + VERTICAL_GAP;

          // Group children by their responsible GM id preserving order
          const gmOrder: string[] = [];
          const gmGroups = new Map<string, LayoutNode[]>();
          for (const lc of layoutChildren) {
            const mgId = String((lc.node as any)?.metadata?.mg_id || 'gm-1');
            if (!gmGroups.has(mgId)) {
              gmOrder.push(mgId);
              gmGroups.set(mgId, []);
            }
            gmGroups.get(mgId)!.push(lc);
          }

          const childrenWithOffsets: LayoutChild[] = [];
          let groupX = 0;
          let maxTotalHeight = childStartY;

          for (const mgId of gmOrder) {
            const grp = gmGroups.get(mgId) || [];
            const row1Count = Math.ceil(grp.length / 2);
            const row1 = grp.slice(0, row1Count);
            const row2 = grp.slice(row1Count);

            const row1W = row1.reduce((a, c) => a + c.width, 0) + Math.max(0, row1.length - 1) * HORIZONTAL_GAP;
            const row2W = row2.reduce((a, c) => a + c.width, 0) + Math.max(0, row2.length - 1) * HORIZONTAL_GAP;
            const grpW = Math.max(CARD_WIDTH, row1W, row2W);

            const row1MaxH = row1.reduce((m, c) => Math.max(m, c.height), 0);
            const row2MaxH = row2.reduce((m, c) => Math.max(m, c.height), 0);

            let rx1 = groupX + (grpW - row1W) / 2;
            for (const c of row1) {
              childrenWithOffsets.push({
                layout: c,
                relX: rx1,
                relY: childStartY,
                isVerticalChild: false,
                isDirectChain: false
              });
              rx1 += c.width + HORIZONTAL_GAP;
            }

            const row2Y = childStartY + row1MaxH + ROW_GAP;
            let rx2 = groupX + (grpW - row2W) / 2;
            for (const c of row2) {
              childrenWithOffsets.push({
                layout: c,
                relX: rx2,
                relY: row2Y,
                isVerticalChild: false,
                isDirectChain: false
              });
              rx2 += c.width + HORIZONTAL_GAP;
            }

            const grpBottom = row2.length > 0 ? (row2Y + row2MaxH) : (childStartY + row1MaxH);
            if (grpBottom > maxTotalHeight) maxTotalHeight = grpBottom;
            groupX += grpW + GM_GROUP_GAP;
          }

          const totalW = Math.max(CARD_WIDTH * 2 + 60, groupX - GM_GROUP_GAP);
          return {
            node,
            width: totalW,
            height: maxTotalHeight,
            cardX: (totalW - CARD_WIDTH) / 2,
            cardY: 0,
            children: childrenWithOffsets
          };
        }

        const childrenTotalWidth =
          layoutChildren.reduce((acc, c) => acc + c.width, 0) +
          (layoutChildren.length - 1) * HORIZONTAL_GAP;

        const isDualRoot = node.type === 'top_management';
        const GM_GAP = 60;
        const rootCardsWidth = isDualRoot ? CARD_WIDTH * 2 + GM_GAP : CARD_WIDTH;

        const myWidth = Math.max(rootCardsWidth, childrenTotalWidth);
        const myCardX = (myWidth - CARD_WIDTH) / 2;
        const myCardY = 0;

        const vertGap = node.type === 'top_management' ? VERTICAL_GAP : VERTICAL_STACK_GAP + 24;
        const childY = CARD_HEIGHT + vertGap;

        const startX = (myWidth - childrenTotalWidth) / 2;
        let currX = startX;
        let maxChildHeight = 0;
        const childrenWithOffsets: LayoutChild[] = [];

        for (const child of layoutChildren) {
          childrenWithOffsets.push({
            layout: child,
            relX: currX,
            relY: childY,
            isVerticalChild: false,
            isDirectChain: false
          });
          if (child.height > maxChildHeight) {
            maxChildHeight = child.height;
          }
          currX += child.width + HORIZONTAL_GAP;
        }

        const myHeight = childY + maxChildHeight;

        return {
          node,
          width: myWidth,
          height: myHeight,
          cardX: myCardX,
          cardY: myCardY,
          children: childrenWithOffsets
        };
      } else {
        // Subordinate hierarchy: place children vertically in a compact column
        const layoutChildren = visibleChildren.map(computeLayout);
        const isSingleChild = layoutChildren.length === 1;
        const spineSpace = isSingleChild ? 0 : SPINE_OFFSET;

        const maxChildWidth = Math.max(...layoutChildren.map(c => c.width));
        const columnWidth = Math.max(CARD_WIDTH, maxChildWidth) + spineSpace;
        const myWidth = Math.max(CARD_WIDTH, columnWidth);
        const myCardX = (myWidth - CARD_WIDTH) / 2;
        const myCardY = 0;

        let currY = CARD_HEIGHT + VERTICAL_STACK_GAP + 15;
        const childrenWithOffsets: LayoutChild[] = [];

        for (let i = 0; i < layoutChildren.length; i++) {
          const child = layoutChildren[i];
          let childRelX: number;
          if (isSingleChild) {
            childRelX = (myWidth - child.width) / 2;
          } else if (lang === 'ar') {
            childRelX = (myWidth - columnWidth) / 2;
          } else {
            childRelX = (myWidth - columnWidth) / 2 + SPINE_OFFSET;
          }

          childrenWithOffsets.push({
            layout: child,
            relX: childRelX,
            relY: currY,
            isVerticalChild: true,
            isDirectChain: isSingleChild
          });

          currY += child.height + VERTICAL_STACK_GAP;
        }

        const myHeight = currY - VERTICAL_STACK_GAP;

        return {
          node,
          width: myWidth,
          height: myHeight,
          cardX: myCardX,
          cardY: myCardY,
          children: childrenWithOffsets
        };
      }
    }

    // Flatten to absolute coordinates
    function flatten(
      layout: LayoutNode,
      boxAbsX: number,
      boxAbsY: number,
      parentCardAbsX?: number,
      parentCardAbsY?: number,
      isVerticalChild: boolean = false,
      isDirectChain: boolean = false,
      parentSpineAbsX?: number
    ): FlatNode[] {
      const myCardAbsX = boxAbsX + layout.cardX;
      const myCardAbsY = boxAbsY + layout.cardY;

      // Handle General Managers dynamically on the same Top Management row (y = 0)
      // Each GM card sits centered directly above its assigned departments, and each department connects to its responsible GM!
      if (layout.node.type === 'top_management') {
        const GM_GAP = 60;
        const treeCenter = boxAbsX + layout.width / 2;
        const rawCoManagers: any[] = Array.isArray((layout.node as any).co_managers) && (layout.node as any).co_managers.length > 0
          ? (layout.node as any).co_managers
          : [
              { id: 'gm-1', title: 'General Manager', title_ar: 'المدير العام', subtitle: 'Executive Leadership (VITAS Iraq)', employee_count: layout.node.employee_count },
              { id: 'gm-2', title: 'General Manager', title_ar: 'المدير العام', subtitle: 'Executive Leadership (VITAS Iraq)', employee_count: layout.node.employee_count }
            ];

        // Compute horizontal span of each GM's assigned departments so each GM sits directly over its own departments
        const gmSpanMap = new Map<string, { minX: number; maxX: number }>();
        for (const childItem of layout.children) {
          const mgId = (childItem.layout.node as any)?.metadata?.mg_id || rawCoManagers[0].id;
          const childCardLeft = boxAbsX + childItem.relX + childItem.layout.cardX;
          const childCardRight = childCardLeft + CARD_WIDTH;
          const cur = gmSpanMap.get(mgId);
          if (!cur) {
            gmSpanMap.set(mgId, { minX: childCardLeft, maxX: childCardRight });
          } else {
            cur.minX = Math.min(cur.minX, childCardLeft);
            cur.maxX = Math.max(cur.maxX, childCardRight);
          }
        }

        const gmPositions: Array<{ id: string; absX: number; node: OrgNode }> = rawCoManagers.map((gm, idx) => {
          const span = gmSpanMap.get(gm.id);
          let absX: number;
          if (span) {
            absX = (span.minX + span.maxX) / 2 - CARD_WIDTH / 2;
          } else {
            const totalGmsWidth = rawCoManagers.length * CARD_WIDTH + (rawCoManagers.length - 1) * GM_GAP;
            absX = treeCenter - totalGmsWidth / 2 + idx * (CARD_WIDTH + GM_GAP);
          }
          const gmNode: OrgNode = {
            ...layout.node,
            id: gm.id,
            title: gm.title || 'General Manager',
            title_ar: gm.title_ar || gm.title || 'المدير العام',
            subtitle: lang === 'ar' ? (gm.subtitle_ar || gm.subtitle || 'مدير عام') : (gm.subtitle || 'Co-General Manager'),
            type: 'top_management',
            employee_count: gm.employee_count ?? layout.node.employee_count,
            metadata: gm.metadata || layout.node.metadata,
            children: layout.node.children.filter((d: any) => (d?.metadata?.mg_id || rawCoManagers[0].id) === gm.id)
          };
          return { id: gm.id, absX, node: gmNode };
        });

        // Prevent overlap between adjacent GM cards on the same Top Management row
        for (let i = 1; i < gmPositions.length; i++) {
          const minAllowedX = gmPositions[i - 1].absX + CARD_WIDTH + GM_GAP;
          if (gmPositions[i].absX < minAllowedX) {
            gmPositions[i].absX = minAllowedX;
          }
        }

        const gmPosById = new Map<string, number>();
        const result: FlatNode[] = gmPositions.map(gp => {
          gmPosById.set(gp.id, gp.absX);
          return {
            node: gp.node,
            absX: gp.absX,
            absY: boxAbsY,
            parentAbsX: undefined,
            parentAbsY: undefined
          };
        });

        for (const childItem of layout.children) {
          const childBoxAbsX = boxAbsX + childItem.relX;
          const childBoxAbsY = boxAbsY + childItem.relY;
          const targetMgId = (childItem.layout.node as any)?.metadata?.mg_id || gmPositions[0]?.id;
          const parentGmAbsX = gmPosById.get(targetMgId) ?? gmPositions[0]?.absX ?? (treeCenter - CARD_WIDTH / 2);

          const childFlat = flatten(
            childItem.layout,
            childBoxAbsX,
            childBoxAbsY,
            parentGmAbsX,
            boxAbsY,
            childItem.isVerticalChild,
            childItem.isDirectChain,
            undefined
          );

          result.push(...childFlat);
        }

        return result;
      }

      // Spine absolute X for vertical children of this node
      const myChildrenSpineAbsX = lang === 'ar'
        ? myCardAbsX + CARD_WIDTH + 14
        : myCardAbsX - 14;

      const result: FlatNode[] = [{
        node: layout.node,
        absX: myCardAbsX,
        absY: myCardAbsY,
        parentAbsX: parentCardAbsX,
        parentAbsY: parentCardAbsY,
        isVerticalChild,
        isDirectChain,
        spineAbsX: parentSpineAbsX
      }];

      for (const childItem of layout.children) {
        const childBoxAbsX = boxAbsX + childItem.relX;
        const childBoxAbsY = boxAbsY + childItem.relY;

        const childFlat = flatten(
          childItem.layout,
          childBoxAbsX,
          childBoxAbsY,
          myCardAbsX,
          myCardAbsY,
          childItem.isVerticalChild,
          childItem.isDirectChain,
          myChildrenSpineAbsX
        );

        result.push(...childFlat);
      }

      return result;
    }

    const CANVAS_PAD_X = 28;
    const CANVAS_PAD_Y = 12;
    const calculated = computeLayout(rootNode);
    const flatNodes = flatten(calculated, CANVAS_PAD_X, CANVAS_PAD_Y);

    // Requirement #5: Credit Coordinator reports directly to Credit Department
    const creditDeptNode = flatNodes.find(
      n => n.node.type === 'department' &&
      (n.node.title.toLowerCase().includes('credit') || n.node.title_ar?.includes('ائتمان'))
    );

    if (creditDeptNode) {
      const coordNode = flatNodes.find(n => n.node.id === 'pos-credit-coordinator');
      if (coordNode) {
        coordNode.parentAbsX = creditDeptNode.absX;
        coordNode.parentAbsY = creditDeptNode.absY;
        coordNode.isVerticalChild = false;
        coordNode.isDirectChain = false;
      }
    }

    // Geometry for horizontal peer bridge between Co-General Managers on the same Top Management row
    const topMgmtNodes = flatNodes.filter(n => n.node.type === 'top_management').sort((a, b) => a.absX - b.absX);
    let gmConnectorData: GMConnectorData | null = null;
    if (topMgmtNodes.length >= 2) {
      const firstGm = topMgmtNodes[0];
      const lastGm = topMgmtNodes[topMgmtNodes.length - 1];
      gmConnectorData = {
        x1: firstGm.absX + CARD_WIDTH,
        x2: lastGm.absX,
        y: firstGm.absY + CARD_HEIGHT / 2,
        midX: (firstGm.absX + CARD_WIDTH + lastGm.absX) / 2,
        busY: firstGm.absY + CARD_HEIGHT + VERTICAL_GAP / 2
      };
    }

    return {
      treeWidth: calculated.width + CANVAS_PAD_X * 2,
      treeHeight: calculated.height + CANVAS_PAD_Y * 2,
      nodes: flatNodes,
      gmConnector: gmConnectorData
    };
  }, [rootNode, collapsedNodes, lang, isA4CompactMode]);

  // Center chart in viewport initially or on fit
  const handleFitScreen = useCallback(() => {
    if (!containerRef.current) return;
    const { clientWidth, clientHeight } = containerRef.current;
    const padding = 60;

    const scaleX = (clientWidth - padding * 2) / Math.max(layoutTree.treeWidth, 600);
    const scaleY = (clientHeight - padding * 2) / Math.max(layoutTree.treeHeight, 400);
    const newZoom = Math.min(Math.max(Math.min(scaleX, scaleY), 0.3), 1.2);

    const newPanX = (clientWidth - layoutTree.treeWidth * newZoom) / 2;
    const newPanY = 75;

    setZoom(newZoom);
    setPan({ x: newPanX, y: newPanY });
  }, [layoutTree]);

  // Run initial center once
  useEffect(() => {
    handleFitScreen();
  }, [handleFitScreen]);

  // Mouse handlers for dragging/panning
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom(prev => Math.min(Math.max(prev * zoomFactor, 0.25), 2.2));
  };

  // Collapse toggle
  const handleToggleCollapse = (nodeId: string) => {
    setCollapsedNodes(prev => {
      const next = new Set(prev);
      const targetId = (nodeId === 'gm-1' || nodeId === 'gm-2') ? rootNode.id : nodeId;
      if (next.has(targetId)) {
        next.delete(targetId);
      } else {
        next.add(targetId);
      }
      return next;
    });
  };

  const handleExpandAll = () => setCollapsedNodes(new Set());

  const handleCollapseAll = () => {
    const allParentIds = new Set<string>();
    function collect(n: OrgNode) {
      if (n.children && n.children.length > 0) {
        allParentIds.add(n.id);
        n.children.forEach(collect);
      }
    }
    rootNode.children.forEach(collect);
    setCollapsedNodes(allParentIds);
  };

  // -------------------------------------------------------------
  // High-Fidelity Export Handlers (Preserving Zoom, Layout & Visio)
  // -------------------------------------------------------------
  const executeExport = async (
    format: ExportFormatType,
    scope: 'current_view' | 'full_diagram' = 'current_view',
    pdfPageFormat: 'fit' | 'a4' | 'a4_landscape' = 'a4_landscape'
  ) => {
    const timestamp = new Date().toISOString().slice(0, 10);
    const baseFilename = `vitas_iraq_org_chart_${timestamp}`;

    if (format === 'json') {
      downloadAsJson(rootNode, `${baseFilename}.json`);
      return;
    }

    if (format === 'visio_vsdx') {
      setIsExporting(true);
      setExportNotice('Generating Microsoft Visio Drawing (.vsdx)...');
      try {
        await new Promise(r => setTimeout(r, 60));
        await downloadAsVisioVsdx(
          layoutTree.nodes,
          layoutTree.treeWidth,
          layoutTree.treeHeight,
          CARD_WIDTH,
          CARD_HEIGHT,
          `${baseFilename}.vsdx`
        );
      } catch (err) {
        console.error('Visio VSDX export error:', err);
        alert('Could not generate Visio .vsdx file.');
      } finally {
        setIsExporting(false);
        setExportNotice(null);
      }
      return;
    }

    if (format === 'visio_vdx') {
      downloadAsVisioVdx(
        layoutTree.nodes,
        layoutTree.treeWidth,
        layoutTree.treeHeight,
        CARD_WIDTH,
        CARD_HEIGHT,
        `${baseFilename}.vdx`
      );
      return;
    }

    if (format === 'visio_csv') {
      downloadAsVisioCsv(rootNode, `${baseFilename}_wizard.csv`);
      return;
    }

    if (!containerRef.current || !canvasContentRef.current) return;

    setIsExporting(true);
    setExportNotice(
      format === 'pdf'
        ? `Generating PDF (${Math.round(zoom * 100)}% zoom scale)...`
        : `Generating high-res PNG (${Math.round(zoom * 100)}% zoom scale)...`
    );

    try {
      // Allow DOM state update
      await new Promise(r => setTimeout(r, 60));

      const zoomPct = Math.round(zoom * 100);

      const dataUrl = await captureDiagramImage(
        containerRef.current,
        canvasContentRef.current,
        {
          scope,
          zoom,
          pan,
          treeWidth: layoutTree.treeWidth,
          treeHeight: layoutTree.treeHeight,
          cardWidth: CARD_WIDTH,
          cardHeight: CARD_HEIGHT,
          includeBackground: true
        }
      );

      if (format === 'png') {
        downloadAsPng(dataUrl, `${baseFilename}.png`);
      } else if (format === 'pdf') {
        await downloadAsPdf(dataUrl, `${baseFilename}.pdf`, {
          pageFormat: pdfPageFormat,
          title: 'Organization Diagram - VITAS Iraq'
        });
      }
    } catch (err) {
      console.error('Error during diagram export:', err);
      alert('Unable to capture diagram. Please ensure graphics hardware acceleration is enabled.');
    } finally {
      setIsExporting(false);
      setExportNotice(null);
    }
  };

  // Quick 1-click downloads preserving current view zoom and layout
  const handleQuickDownloadPdf = () => executeExport('pdf', 'full_diagram', 'a4_landscape');
  const handleQuickDownloadPng = () => executeExport('png', 'current_view', 'fit');
  const handleQuickDownloadVisio = () => executeExport('visio_vsdx', 'full_diagram', 'fit');
  const handleQuickDownloadVisioVsdx = () => executeExport('visio_vsdx', 'full_diagram', 'fit');
  const handleQuickDownloadVisioVdx = () => executeExport('visio_vdx', 'full_diagram', 'fit');
  const handleQuickDownloadVisioCsv = () => executeExport('visio_csv', 'full_diagram', 'fit');

  return (
    <div
      className="relative w-full h-[calc(100vh-140px)] bg-[#0a0c10] overflow-hidden rounded-3xl border border-white/10 shadow-2xl"
      style={{
        backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.07) 1px, transparent 1px)',
        backgroundSize: '28px 28px'
      }}
    >
      {/* Export processing toast notification */}
      {isExporting && exportNotice && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-semibold animate-pulse">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Floating Toolbar */}
      <div className="absolute top-4 left-4 right-4 z-20 pointer-events-auto export-exclude">
        <DiagramToolbar
          lang={lang}
          zoom={zoom}
          onZoomIn={() => setZoom(prev => Math.min(prev + 0.1, 2.0))}
          onZoomOut={() => setZoom(prev => Math.max(prev - 0.1, 0.3))}
          onResetView={() => {
            const clientW = containerRef.current?.clientWidth || 1000;
            setZoom(1);
            setPan({ x: (clientW - layoutTree.treeWidth * 1) / 2, y: 75 });
          }}
          onFitScreen={handleFitScreen}
          onExpandAll={handleExpandAll}
          onCollapseAll={handleCollapseAll}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          onClearSearch={() => setSearchTerm('')}
          statusFilter={statusFilter}
          onStatusFilterChange={onStatusFilterChange}
          selectedNodeId={selectedNode ? selectedNode.id : null}
          onClearSelection={() => setSelectedNode(null)}
          onDownloadPdf={handleQuickDownloadPdf}
          onDownloadPng={handleQuickDownloadPng}
          onDownloadVisio={handleQuickDownloadVisio}
          onDownloadVisioVsdx={handleQuickDownloadVisioVsdx}
          onDownloadVisioVdx={handleQuickDownloadVisioVdx}
          onDownloadVisioCsv={handleQuickDownloadVisioCsv}
          onOpenExportModal={() => setIsExportModalOpen(true)}
          isExporting={isExporting}
          isA4CompactMode={isA4CompactMode}
          onToggleA4CompactMode={() => setIsA4CompactMode(prev => !prev)}
        />
      </div>

      {/* Interactive Infinite Canvas */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        className={`w-full h-full relative cursor-grab active:cursor-grabbing select-none ${
          isDragging ? 'canvas-dragging' : ''
        }`}
        style={{
          backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }}
      >
        <div
          ref={canvasContentRef}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
            transition: isDragging ? 'none' : 'transform 0.1s ease-out',
            width: Math.max(layoutTree.treeWidth, 1200) + 120,
            height: Math.max(layoutTree.treeHeight, 800) + 120,
            position: 'absolute',
            top: 0,
            left: 0
          }}
        >
          {/* SVG Connector Lines */}
          <svg
            className="absolute top-0 left-0 w-full h-full pointer-events-none"
            style={{ overflow: 'visible' }}
          >
            <defs>
              <linearGradient id="connectorGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              <linearGradient id="highlightGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#2dd4bf" />
                <stop offset="100%" stopColor="#0d9488" />
              </linearGradient>
            </defs>

            {/* Co-General Managers horizontal dashed peer bridge (same Top Management level) */}
            {rootNode.type === 'top_management' && layoutTree.gmConnector && (
              <g key="gm-dual-connectors">
                <path
                  d={`M ${layoutTree.gmConnector.x1} ${layoutTree.gmConnector.y} L ${layoutTree.gmConnector.x2} ${layoutTree.gmConnector.y}`}
                  fill="none"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  strokeDasharray="8 5"
                  strokeLinecap="round"
                  opacity={0.95}
                />
                <circle cx={layoutTree.gmConnector.x1} cy={layoutTree.gmConnector.y} r="4" fill="#0d9488" />
                <circle cx={layoutTree.gmConnector.x2} cy={layoutTree.gmConnector.y} r="4" fill="#0d9488" />
              </g>
            )}

            {layoutTree.nodes.map((item) => {
              if (item.parentAbsX === undefined || item.parentAbsY === undefined) {
                return null;
              }

              const isHighlighted =
                reportingPathNodeIds.has(item.node.id) &&
                (selectedNode?.id === item.node.id || reportingPathNodeIds.has(item.node.id));

              let pathD = '';

              if (item.isVerticalChild && !item.isDirectChain && item.spineAbsX !== undefined) {
                // Vertical spine connector (multiple siblings stacked vertically under a department)
                // Start stem safely behind parent card so it emerges seamlessly from any card height
                const parentBottomX = item.parentAbsX + CARD_WIDTH / 2;
                const parentStemStartY = item.parentAbsY + CARD_HEIGHT - 44;
                const spineX = item.spineAbsX;
                const branchY = item.absY + CARD_HEIGHT / 2;
                const childConnectX = lang === 'ar' ? item.absX + CARD_WIDTH : item.absX;
                const stepY = item.parentAbsY + CARD_HEIGHT + 14;

                pathD = `M ${parentBottomX} ${parentStemStartY} L ${parentBottomX} ${stepY} L ${spineX} ${stepY} L ${spineX} ${branchY} L ${childConnectX} ${branchY}`;
              } else if (item.isDirectChain) {
                // Single child vertical chain: straight vertical line from parent bottom to child top
                const startX = item.parentAbsX + CARD_WIDTH / 2;
                const startY = item.parentAbsY + CARD_HEIGHT - 44;
                const endX = item.absX + CARD_WIDTH / 2;
                const endY = item.absY + 6;
                pathD = `M ${startX} ${startY} L ${endX} ${endY}`;
              } else if (item.node.type === 'department') {
                // Department branching cleanly from its responsible GM card bottom-center down to its bus and into the department top
                const startX = item.parentAbsX + CARD_WIDTH / 2;
                const startY = item.parentAbsY + CARD_HEIGHT - 44;
                const endX = item.absX + CARD_WIDTH / 2;
                const endY = item.absY + 6;
                const isSecondRow = item.absY > (item.parentAbsY + CARD_HEIGHT) + VERTICAL_GAP + 40;
                const busY = isSecondRow ? (item.absY - 26) : (item.parentAbsY + CARD_HEIGHT + VERTICAL_GAP / 2);
                pathD = `M ${startX} ${startY} L ${startX} ${busY} L ${endX} ${busY} L ${endX} ${endY}`;
              } else {
                // Standard horizontal stepped connector (Office -> Wings & Office 2-row grid)
                const startX = item.parentAbsX + CARD_WIDTH / 2;
                const startY = item.parentAbsY + CARD_HEIGHT - 44;
                const endX = item.absX + CARD_WIDTH / 2;
                const endY = item.absY + 6;
                const verticalDist = item.absY - (item.parentAbsY + CARD_HEIGHT);
                const isSecondRowChild = verticalDist > 80;
                const midY = isSecondRowChild
                  ? (item.absY - 20)
                  : ((item.parentAbsY + CARD_HEIGHT) + verticalDist / 2);
                pathD = `M ${startX} ${startY} L ${startX} ${midY} L ${endX} ${midY} L ${endX} ${endY}`;
              }

              return (
                <path
                  key={`line-${item.node.id}`}
                  d={pathD}
                  fill="none"
                  stroke={isHighlighted ? '#0d9488' : '#475569'}
                  strokeWidth={isHighlighted ? 2.5 : 1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="transition-all duration-300"
                />
              );
            })}
          </svg>

          {/* Org Node Cards */}
          {layoutTree.nodes.map((item) => (
            <div
              key={item.node.id}
              style={{
                position: 'absolute',
                left: `${item.absX}px`,
                top: `${item.absY}px`,
                width: `${CARD_WIDTH}px`
              }}
            >
              <OrgNodeCard
                node={item.node}
                lang={lang}
                isCollapsed={collapsedNodes.has(item.node.id) || (item.node.type === 'top_management' && collapsedNodes.has(rootNode.id))}
                onToggleCollapse={handleToggleCollapse}
                isSelected={selectedNode?.id === item.node.id || (selectedNode?.id === rootNode.id && (item.node.id === 'gm-1' || item.node.id === 'gm-2'))}
                onSelectNode={(node) => {
                  setSelectedNode(node);
                }}
                isInReportingPath={reportingPathNodeIds.has(item.node.id) || (reportingPathNodeIds.has(rootNode.id) && (item.node.id === 'gm-1' || item.node.id === 'gm-2'))}
                isSearchMatched={searchMatchedNodeIds.has(item.node.id) || (searchMatchedNodeIds.has(rootNode.id) && (item.node.id === 'gm-1' || item.node.id === 'gm-2'))}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Node Details Inspection Drawer */}
      <div className="export-exclude">
        <NodeDetailsDrawer
          node={selectedNode}
          lang={lang}
          onClose={() => setSelectedNode(null)}
          onNavigateToNode={(nodeId) => {
            function find(n: OrgNode): OrgNode | null {
              if (n.id === nodeId) return n;
              for (const c of n.children) {
                const res = find(c);
                if (res) return res;
              }
              return null;
            }
            const target = find(rootNode);
            if (target) setSelectedNode(target);
          }}
        />
      </div>

      {/* Advanced Export Modal */}
      <ExportDiagramModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        lang={lang}
        currentZoom={zoom}
        onExecuteExport={executeExport}
      />
    </div>
  );
};
