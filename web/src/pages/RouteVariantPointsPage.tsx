import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import RoutePointModal, { type RoutePoint } from '../components/RoutePointModal';
import {
  fetchRoutePoints,
  saveRoutePoint,
  deleteRoutePoint,
} from '../api/routePoints';
import { getDepartmentsForUser } from '../api/departments';

import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import type { LatLngExpression } from 'leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER: LatLngExpression = [59.9139, 10.7522]; // Oslo

// ČIA KEITI SMEIGTUKŲ SPALVAS
interface ColorConfig {
  matavfall: string;
  restavfall: string;
  papir: string;
  glass: string;
  hageavfall: string;
  default: string;
}

// spalvos smeigtukui (iki 2 tipų)
function getPointColors(p: RoutePoint, cfg: ColorConfig): string[] {
  const colors: string[] = [];
  if (p.matavfall) colors.push(cfg.matavfall);
  if (p.restavfall) colors.push(cfg.restavfall);
  if (p.papir) colors.push(cfg.papir);
  if (p.glass) colors.push(cfg.glass);
  if (p.hageavfall) colors.push(cfg.hageavfall);
  if (!colors.length) colors.push(cfg.default);
  return colors.slice(0, 2);
}

function getContainerLabel(p: RoutePoint): string {
  const labels: string[] = [];
  if (p.matavfall) labels.push('matavfall');
  if (p.restavfall) labels.push('restavfall');
  if (p.papir) labels.push('papir');
  if (p.glass) labels.push('glass');
  if (p.hageavfall) labels.push('hageavfall');
  if (labels.length === 0) return '-';
  return labels.join(', ');
}

// „smeigtuko“ ikona per DivIcon, su galimybe 2 spalvom
function createPinIcon(colors: string[], selected: boolean): L.DivIcon {
  const size = selected ? 24 : 18;
  const borderColor = selected ? '#f97316' : '#0f172a';

  const [c1, c2] =
    colors.length === 1 ? [colors[0], colors[0]] : [colors[0], colors[1]];

  const html = `
    <div style="position: relative; transform: translate(-50%, -100%);">
      <div style="
        width:${size}px;
        height:${size}px;
        background: linear-gradient(90deg, ${c1} 0%, ${c1} 50%, ${c2} 50%, ${c2} 100%);
        border-radius:50% 50% 50% 0;
        transform:rotate(-45deg);
        box-shadow:0 0 0 2px ${borderColor};
      "></div>
      <div style="
        position:absolute;
        left:50%;
        top:${size - 4}px;
        width:2px;
        height:6px;
        background:${borderColor};
        transform:translateX(-50%);
      "></div>
    </div>
  `;

  return L.divIcon({
    className: '',
    html,
    iconSize: [size, size + 6],
    iconAnchor: [size / 2, size + 6],
  });
}

async function geocodeAddress(
  address: string,
): Promise<{ lat: number | null; lon: number | null }> {
  try {
    const q = `${address}, Norway`;
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
        q,
      )}`,
      {
        headers: {
          'Accept-Language': 'no',
          'User-Agent': 'FleetMindAdmin/1.0 (contact: your-email@example.com)',
        },
      },
    );

    if (!res.ok) {
      console.warn('Geocode failed for', address, res.status);
      return { lat: null, lon: null };
    }

    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) {
      console.warn('No geocode result for', address);
      return { lat: null, lon: null };
    }

    const first = data[0];
    const lat = first.lat ? Number(first.lat) : null;
    const lon = first.lon ? Number(first.lon) : null;

    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      return { lat: null, lon: null };
    }

    return { lat, lon };
  } catch (err) {
    console.error('Geocode error for', address, err);
    return { lat: null, lon: null };
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const RouteVariantPointsPage: React.FC = () => {
  const { routeCode } = useParams<{ routeCode: string }>();
  const navigate = useNavigate();

  const currentUserRaw =
    typeof window !== 'undefined'
      ? localStorage.getItem('currentUser')
      : null;
  const currentUser = currentUserRaw ? JSON.parse(currentUserRaw) : null;
  const orgId: string | null = currentUser?.org_id || null;
  const userId: string | null =
    currentUser?.user_id || currentUser?.userId || null;

  const departmentFromUser: string | null =
    currentUser?.department_id ||
    currentUser?.departmentId ||
    currentUser?.department?.department_id ||
    currentUser?.department?.id ||
    null;

  const [resolvedDepartmentId, setResolvedDepartmentId] =
    useState<string | null>(departmentFromUser);

  const [points, setPoints] = useState<RoutePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPoint, setEditingPoint] = useState<RoutePoint | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [importing, setImporting] = useState(false);

  const [bulkType, setBulkType] = useState<
    'matavfall' | 'restavfall' | 'papir' | 'glass' | 'hageavfall' | ''
  >('');
  const [bulkUpdating, setBulkUpdating] = useState(false);

  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  const [mapStyle, setMapStyle] = useState<'standard' | 'satellite'>('standard');

  const [colorConfig] = useState<ColorConfig>({
    matavfall: '#22c55e',
    restavfall: '#e5e7eb',
    papir: '#3b82f6',
    glass: '#38bdf8',
    hageavfall: '#84cc16',
    default: '#9ca3af',
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  // resizable layout state
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);
  const [mapWidthRatio, setMapWidthRatio] = useState(0.5); // 0..1 (map side)
  const [mapHeight, setMapHeight] = useState(400); // px
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const [isResizingHeight, setIsResizingHeight] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // fonas: click ant tuščios vietos – reset zoom (nuimame fokusą)
  const handleBackgroundClick = (
    e: React.MouseEvent<HTMLDivElement, MouseEvent>,
  ) => {
    if (e.target === e.currentTarget) {
      setSelectedPointId(null);
    }
  };

  // mouse move / up listeneriai resize'ui
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isResizingSplit && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const relativeX = e.clientX - rect.left;
        // table kairėje, map dešinėje; map ratio – kiek dešinio ploto
        let ratio = (rect.width - relativeX) / rect.width;
        ratio = Math.min(0.85, Math.max(0.25, ratio));
        setMapWidthRatio(ratio);
      }

      if (isResizingHeight && mapWrapperRef.current) {
        const rect = mapWrapperRef.current.getBoundingClientRect();
        let newHeight = e.clientY - rect.top;
        newHeight = Math.min(900, Math.max(250, newHeight));
        setMapHeight(newHeight);
      }
    };

    const handleMouseUp = () => {
      if (isResizingSplit || isResizingHeight) {
        setIsResizingSplit(false);
        setIsResizingHeight(false);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingSplit, isResizingHeight]);

  // department resolve
  useEffect(() => {
    const resolveDept = async () => {
      if (departmentFromUser) {
        setResolvedDepartmentId(departmentFromUser);
        return;
      }

      if (!userId) {
        setResolvedDepartmentId(null);
        return;
      }

      try {
        const deps = await getDepartmentsForUser(userId);
        if (deps.length > 0) {
          setResolvedDepartmentId(deps[0].department_id);
        } else {
          setResolvedDepartmentId(null);
        }
      } catch (err) {
        console.error('Failed to resolve department for user:', err);
        setResolvedDepartmentId(null);
      }
    };

    resolveDept();
  }, [departmentFromUser, userId]);

  // load points
  useEffect(() => {
    const doLoad = async () => {
      if (!orgId || !routeCode) {
        setPoints([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError(null);
      try {
        const data = await fetchRoutePoints(orgId, routeCode);
        setPoints(data);
      } catch (err: any) {
        console.error(err);
        setLoadError(err.message || 'Failed to load route points');
      } finally {
        setLoading(false);
      }
    };

    doLoad();
  }, [orgId, routeCode]);

  const pointsWithCoords = useMemo(
    () =>
      points.filter(
        (p) =>
          p.latitude !== null &&
          p.latitude !== undefined &&
          p.longitude !== null &&
          p.longitude !== undefined,
      ),
    [points],
  );

  const focusedPoint: RoutePoint | null = useMemo(() => {
    if (!selectedPointId) return null;
    return pointsWithCoords.find((p) => p.id === selectedPointId) || null;
  }, [selectedPointId, pointsWithCoords]);

  // Centras maršruto arba pasirinkto taško
  const routeCenter: LatLngExpression = useMemo(() => {
    if (pointsWithCoords.length === 0) return DEFAULT_CENTER;

    let sumLat = 0;
    let sumLng = 0;
    pointsWithCoords.forEach((p) => {
      sumLat += Number(p.latitude);
      sumLng += Number(p.longitude);
    });
    return [sumLat / pointsWithCoords.length, sumLng / pointsWithCoords.length];
  }, [pointsWithCoords]);

  const mapCenter: LatLngExpression = focusedPoint
    ? [focusedPoint.latitude as number, focusedPoint.longitude as number]
    : routeCenter;

  // kai fokusuotas taškas – zoominam stipriau
  const mapZoom = focusedPoint ? 18 : 13;

  // kad persikurtų map instancija kai keičiasi fokuso taškas ar stilius
  const mapKey = `${mapStyle}-${focusedPoint ? focusedPoint.id : 'all'}`;

  // sąraše rodom taip, kad pasirinktas taškas būtų viršuje
  const orderedPoints: RoutePoint[] = useMemo(() => {
    if (!selectedPointId) return points;
    const idx = points.findIndex((p) => p.id === selectedPointId);
    if (idx <= 0) return points;
    const selected = points[idx];
    const others = points.filter((p) => p.id !== selectedPointId);
    return [selected, ...others];
  }, [points, selectedPointId]);

  const handleSelectPoint = (point: RoutePoint) => {
    setSelectedPointId(point.id);
  };

  const openEdit = (point: RoutePoint) => {
    setEditingPoint(point);
    setSelectedPointId(point.id);
    setIsModalOpen(true);
  };

  const openCreate = () => {
    const newPoint: RoutePoint = {
      id: `new-${Date.now()}`,
      address: '',
      latitude: null,
      longitude: null,
      matavfall: false,
      restavfall: false,
      papir: false,
      glass: false,
      hageavfall: false,
    };
    setEditingPoint(newPoint);
    setSelectedPointId(newPoint.id);
    setIsModalOpen(true);
  };

  const handleSavePoint = async (updated: RoutePoint) => {
    if (!orgId || !routeCode) {
      alert('Missing organization or route code');
      return;
    }

    if (!resolvedDepartmentId) {
      alert('Missing department for this user – cannot create route.');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveRoutePoint(
        orgId,
        routeCode,
        resolvedDepartmentId,
        updated,
      );

      setPoints((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        if (exists) {
          return prev.map((p) => (p.id === saved.id ? saved : p));
        }
        return [...prev, saved];
      });

      setIsModalOpen(false);
      setEditingPoint(null);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to save route point');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseModal = () => {
    if (saving) return;
    setIsModalOpen(false);
    setEditingPoint(null);
  };

  const exportCsv = () => {
    if (!points || points.length === 0) {
      alert('No points to export');
      return;
    }

    const header = [
      'address',
      'latitude',
      'longitude',
      'matavfall',
      'restavfall',
      'papir',
      'glass',
      'hageavfall',
    ];

    const rows = points.map((p) => [
      p.address ?? '',
      p.latitude ?? '',
      p.longitude ?? '',
      p.matavfall ? '1' : '0',
      p.restavfall ? '1' : '0',
      p.papir ? '1' : '0',
      p.glass ? '1' : '0',
      p.hageavfall ? '1' : '0',
    ]);

    const escape = (value: unknown) => {
      const str = String(value ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const csvLines = [
      header.join(','),
      ...rows.map((row) => row.map(escape).join(',')),
    ];

    const blob = new Blob([csvLines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `route_${routeCode || 'variant'}_points.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // kad galima būtų vėl tą patį failą pasirinkt
    event.target.value = '';

    if (!orgId || !routeCode) {
      alert('Missing organization or route code');
      return;
    }
    if (!resolvedDepartmentId) {
      alert('Missing department for this user – cannot import.');
      return;
    }

    setImporting(true);

    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (lines.length < 2) {
        alert('File looks empty');
        return;
      }

      const headerLine = lines[0];

      // nustatom skirtuką: tab / ; / ,
      let delimiter: string = ',';
      if (headerLine.includes('\t')) {
        delimiter = '\t';
      } else if (headerLine.includes(';')) {
        delimiter = ';';
      }

      // helperis eilutei išparsinti
      const parseLine = (line: string): string[] => {
        if (delimiter === ',') {
          // normalus CSV su kableliais ir kabutėm
          const parts =
            line
              .match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g)
              ?.map((segment) => {
                const trimmed = segment.trim();
                if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
                  return trimmed.slice(1, -1).replace(/""/g, '"');
                }
                return trimmed;
              }) ?? [];
          return parts;
        }

        // tab / kabliataškis / kt.
        return line.split(delimiter).map((cell) => cell.trim());
      };

      const headerCells = parseLine(headerLine);
      const header = headerCells.map((h) => h.toLowerCase());

      const idx = (name: string) => header.indexOf(name);

      // mūsų laukų indeksai (pagal tavo failą)
      const idxAddressFull = idx('address'); // jei yra pilnas Address
      const idxStreet = idx('adressenavn');
      const idxHouseNo = idx('husnr');
      const idxLetter = idx('bokstav');
      const idxPostnr = idx('eierrepr. postnr');
      const idxPoststed = idx('eierrepr. poststed');
      const idxKommune = idx('kommune');

      const idxLat = idx('latitude');
      const idxLng = idx('longitude');

      const idxMat = idx('matavfall');
      const idxRest = idx('restavfall');
      const idxPapir = idx('papir');
      const idxGlass = idx('glass');
      const idxHage = idx('hageavfall');

      // Reikalavimas: turi būti arba "Address", arba bent "Adressenavn"
      if (idxAddressFull === -1 && idxStreet === -1) {
        alert(
          'CSV must contain either a "Address" column or ("Adressenavn" + Husnr/Bokstav/...) columns',
        );
        return;
      }

      const parseBool = (v: string) => {
        const val = v.toLowerCase();
        return (
          val === '1' ||
          val === 'true' ||
          val === 'yes' ||
          val === 'y' ||
          val === 'x'
        );
      };

      const importedPoints: RoutePoint[] = [];

      for (let i = 1; i < lines.length; i++) {
        const raw = lines[i];
        if (!raw) continue;

        const parts = parseLine(raw);

        const get = (idxCol: number) =>
          idxCol >= 0 && idxCol < parts.length ? parts[idxCol] : '';

        // 1) adresas iš "Address" jei yra
        let address = idxAddressFull >= 0 ? get(idxAddressFull) : '';

        // 2) jei nėra "Address" arba tuščias – konstruojam iš laukų
        if (!address && idxStreet >= 0) {
          const street = get(idxStreet);
          const houseNo = idxHouseNo >= 0 ? get(idxHouseNo) : '';
          const letter = idxLetter >= 0 ? get(idxLetter) : '';
          const postnr = idxPostnr >= 0 ? get(idxPostnr) : '';
          const poststed = idxPoststed >= 0 ? get(idxPoststed) : '';
          const kommune = idxKommune >= 0 ? get(idxKommune) : '';

          const streetPart = [street, `${houseNo}${letter}`.trim()]
            .filter(Boolean)
            .join(' ')
            .trim();

          const postPart = [postnr, poststed].filter(Boolean).join(' ').trim();
          const kommunePart = kommune;

          const bits = [streetPart, postPart, kommunePart].filter(Boolean);
          if (bits.length > 0) {
            address = bits.join(', ');
          }
        }

        if (!address) {
          // visiškai be adreso – ignoruojam
          continue;
        }

        const latStr = idxLat >= 0 ? get(idxLat) : '';
        const lngStr = idxLng >= 0 ? get(idxLng) : '';

        const latitude =
          latStr !== '' && !isNaN(Number(latStr)) ? Number(latStr) : null;
        const longitude =
          lngStr !== '' && !isNaN(Number(lngStr)) ? Number(lngStr) : null;

        const point: RoutePoint = {
          id: `new-${Date.now()}-${i}`,
          address,
          latitude,
          longitude,
          matavfall: idxMat >= 0 ? parseBool(get(idxMat)) : false,
          restavfall: idxRest >= 0 ? parseBool(get(idxRest)) : false,
          papir: idxPapir >= 0 ? parseBool(get(idxPapir)) : false,
          glass: idxGlass >= 0 ? parseBool(get(idxGlass)) : false,
          hageavfall: idxHage >= 0 ? parseBool(get(idxHage)) : false,
        };

        importedPoints.push(point);
      }

      if (importedPoints.length === 0) {
        alert('No valid rows found in file');
        return;
      }

      // Geocode'inam trūkstamas koordinates
      for (const p of importedPoints) {
        if (p.latitude == null || p.longitude == null) {
          const { lat, lon } = await geocodeAddress(p.address);
          if (lat != null && lon != null) {
            p.latitude = lat;
            p.longitude = lon;
          }
          // pauzė, kad neperkraut serviso
          await sleep(500);
        }
      }

      const savedPoints: RoutePoint[] = [];

      for (const p of importedPoints) {
        const saved = await saveRoutePoint(
          orgId,
          routeCode,
          resolvedDepartmentId,
          p,
        );
        savedPoints.push(saved);
      }

      setPoints((prev) => [...prev, ...savedPoints]);
      alert(`Imported ${savedPoints.length} points`);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to import file');
    } finally {
      setImporting(false);
    }
  };

  const importCsv = () => {
    if (!resolvedDepartmentId) {
      alert('Missing department for this user – cannot import.');
      return;
    }
    if (!fileInputRef.current) return;
    fileInputRef.current.click();
  };

  const handleDeleteAllPoints = async () => {
    if (!orgId || !routeCode) {
      alert('Missing organization or route code');
      return;
    }
    if (!resolvedDepartmentId) {
      alert('Missing department for this user – cannot delete.');
      return;
    }
    if (!points || points.length === 0) {
      alert('No points to delete');
      return;
    }

    const first = window.confirm(
      'This will permanently delete ALL points for this route variant. Do you want to continue?',
    );
    if (!first) return;

    const second = window.confirm(
      'ARE YOU ABSOLUTELY SURE? This cannot be undone.',
    );
    if (!second) return;

    try {
      setDeletingAll(true);

      // trinam visus taškus po vieną per DELETE /route-points/:id
      for (const p of points) {
        if (!p.id) continue;
        await deleteRoutePoint(p.id);
      }

      setPoints([]);
      setSelectedPointId(null);
      rowRefs.current = {};

      alert('All points for this route variant have been deleted.');
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to delete all points');
    } finally {
      setDeletingAll(false);
    }
  };

  const handleBulkApplyContainer = async () => {
    if (!orgId || !routeCode) {
      alert('Missing organization or route code');
      return;
    }
    if (!resolvedDepartmentId) {
      alert('Missing department for this user – cannot update.');
      return;
    }
    if (!bulkType) {
      alert('Select container type first');
      return;
    }
    if (!points.length) {
      alert('No points to update');
      return;
    }

    const ok = window.confirm(
      `This will set ALL points in this route variant to "${bulkType}" (other container types will be turned off). Continue?`,
    );
    if (!ok) return;

    try {
      setBulkUpdating(true);

      const updatedPoints: RoutePoint[] = [];

      for (const p of points) {
        const updated: RoutePoint = {
          ...p,
          matavfall: false,
          restavfall: false,
          papir: false,
          glass: false,
          hageavfall: false,
        };

        switch (bulkType) {
          case 'matavfall':
            updated.matavfall = true;
            break;
          case 'restavfall':
            updated.restavfall = true;
            break;
          case 'papir':
            updated.papir = true;
            break;
          case 'glass':
            updated.glass = true;
            break;
          case 'hageavfall':
            updated.hageavfall = true;
            break;
        }

        const saved = await saveRoutePoint(
          orgId,
          routeCode,
          resolvedDepartmentId,
          updated,
        );
        updatedPoints.push(saved);
      }

      setPoints(updatedPoints);
      alert(`Updated ${updatedPoints.length} points`);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to apply container type to all points');
    } finally {
      setBulkUpdating(false);
    }
  };

  return (
    <div style={{ padding: '2rem' }} onClick={handleBackgroundClick}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          navigate('/routes');
        }}
        style={{
          background: '#374151',
          color: 'white',
          border: 'none',
          padding: '0.45rem 0.9rem',
          borderRadius: 6,
          marginBottom: '1rem',
          cursor: 'pointer',
        }}
      >
        ← Back to routes
      </button>

      <h1 style={{ marginBottom: '1.5rem' }}>Route Variant {routeCode}</h1>

      {!orgId && (
        <div
          style={{
            background: '#7f1d1d',
            color: 'white',
            padding: '0.5rem 0.75rem',
            borderRadius: 6,
            marginBottom: '0.75rem',
            fontSize: 14,
          }}
        >
          Cannot detect organization for current user.
        </div>
      )}

      {!resolvedDepartmentId && (
        <div
          style={{
            background: '#7f1d1d',
            color: 'white',
            padding: '0.5rem 0.75rem',
            borderRadius: 6,
            marginBottom: '0.75rem',
            fontSize: 14,
          }}
        >
          Cannot detect department for current user. New routes cannot be
          created.
        </div>
      )}

      {loadError && (
        <div
          style={{
            background: '#7f1d1d',
            color: 'white',
            padding: '0.5rem 0.75rem',
            borderRadius: 6,
            marginBottom: '0.75rem',
            fontSize: 14,
          }}
        >
          {loadError}
        </div>
      )}

      {/* Buttons row */}
      <div
        style={{
          marginBottom: '1rem',
          display: 'flex',
          gap: '1rem',
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={openCreate}
          disabled={!resolvedDepartmentId}
          style={{
            background: resolvedDepartmentId ? '#6366f1' : '#4b5563',
            padding: '0.45rem 0.9rem',
            borderRadius: 6,
            border: 'none',
            color: 'white',
            cursor: resolvedDepartmentId ? 'pointer' : 'not-allowed',
          }}
        >
          + Add point
        </button>

        <button
          onClick={importCsv}
          disabled={importing || !resolvedDepartmentId}
          style={{
            background:
              importing || !resolvedDepartmentId ? '#4b5563' : '#3b82f6',
            padding: '0.45rem 0.9rem',
            borderRadius: 6,
            border: 'none',
            color: 'white',
            cursor:
              importing || !resolvedDepartmentId ? 'not-allowed' : 'pointer',
          }}
        >
          {importing ? 'Importing…' : 'Import CSV/Excel'}
        </button>

        <button
          onClick={exportCsv}
          style={{
            background: '#10b981',
            padding: '0.45rem 0.9rem',
            borderRadius: 6,
            border: 'none',
            color: 'white',
            cursor: 'pointer',
          }}
        >
          Export CSV/Excel
        </button>

        {/* Bulk containers */}
        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: 13, color: '#9ca3af' }}>Bulk containers:</span>
<select
  value={bulkType}
  onChange={(e) =>
    setBulkType(
      e.target.value as
        | 'matavfall'
        | 'restavfall'
        | 'papir'
        | 'glass'
        | 'hageavfall'
        | '',
    )
  }
  style={{
    background: '#020617',
    color: 'white',
    border: '1px solid #4b5563',
    borderRadius: 6,
    padding: '0.35rem 0.5rem',
    fontSize: 13,
  }}
>
            <option value="">Select type…</option>
            <option value="matavfall">matavfall</option>
            <option value="restavfall">restavfall</option>
            <option value="papir">papir</option>
            <option value="glass">glass</option>
            <option value="hageavfall">hageavfall</option>
          </select>
          <button
            onClick={handleBulkApplyContainer}
            disabled={!bulkType || !points.length || bulkUpdating}
            style={{
              background:
                !bulkType || !points.length || bulkUpdating
                  ? '#4b5563'
                  : '#0ea5e9',
              padding: '0.35rem 0.7rem',
              borderRadius: 6,
              border: 'none',
              color: 'white',
              fontSize: 13,
              cursor:
                !bulkType || !points.length || bulkUpdating
                  ? 'not-allowed'
                  : 'pointer',
            }}
          >
            {bulkUpdating ? 'Applying…' : 'Apply to all'}
          </button>
        </div>

        <button
          onClick={handleDeleteAllPoints}
          disabled={deletingAll || !points || points.length === 0}
          style={{
            background: deletingAll ? '#4b5563' : '#b91c1c',
            padding: '0.45rem 0.9rem',
            borderRadius: 6,
            border: 'none',
            color: 'white',
            cursor:
              deletingAll || !points || points.length === 0
                ? 'not-allowed'
                : 'pointer',
          }}
        >
          {deletingAll ? 'Deleting...' : 'Hard delete ALL points'}
        </button>

        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 13, color: '#9ca3af' }}>Map type:</span>
          <button
            onClick={() => setMapStyle('standard')}
            style={{
              padding: '0.25rem 0.6rem',
              borderRadius: 999,
              border: 'none',
              fontSize: 12,
              cursor: 'pointer',
              background: mapStyle === 'standard' ? '#3b82f6' : '#1f2937',
              color: 'white',
            }}
          >
            Standard
          </button>
          <button
            onClick={() => setMapStyle('satellite')}
            style={{
              padding: '0.25rem 0.6rem',
              borderRadius: 999,
              border: 'none',
              fontSize: 12,
              cursor: 'pointer',
              background: mapStyle === 'satellite' ? '#3b82f6' : '#1f2937',
              color: 'white',
            }}
          >
            Satellite
          </button>
        </div>
      </div>

      {(importing || deletingAll || bulkUpdating) && (
        <div
          style={{
            marginBottom: '0.75rem',
            fontSize: 13,
            color: '#e5e7eb',
            opacity: 0.9,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {importing && 'Importing points… This may take a few seconds.'}
          {deletingAll && !importing && !bulkUpdating && 'Deleting all points…'}
          {bulkUpdating &&
            !importing &&
            !deletingAll &&
            'Updating containers for all points…'}
        </div>
      )}

      {/* TABLE + MAP */}
      <div
        ref={containerRef}
        style={{
          display: 'flex',
          gap: '0.75rem',
          alignItems: 'stretch',
          minHeight: '320px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Table side */}
        <div
          style={{
            flexBasis: `${(1 - mapWidthRatio) * 100}%`,
            flexGrow: 0,
            flexShrink: 0,
            minWidth: '260px',
            overflowX: 'auto',
          }}
        >
          {loading ? (
            <p>Loading points...</p>
          ) : orderedPoints.length === 0 ? (
            <p>No points for this route variant yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ background: '#1e293b' }}>
                <tr>
                  <th
                    style={{
                      padding: 8,
                      borderBottom: '1px solid #334155',
                    }}
                  >
                    #
                  </th>
                  <th
                    style={{
                      padding: 8,
                      borderBottom: '1px solid #334155',
                    }}
                  >
                    Address
                  </th>
                  <th
                    style={{
                      padding: 8,
                      borderBottom: '1px solid #334155',
                    }}
                  >
                    Containers
                  </th>
                  <th
                    style={{
                      padding: 8,
                      borderBottom: '1px solid #334155',
                    }}
                  >
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {orderedPoints.map((p, idx) => {
                  const isSelected = p.id === selectedPointId;
                  return (
                    <tr
                      key={p.id}
                      ref={(el) => {
                        if (el) {
                          rowRefs.current[p.id] = el;
                        }
                      }}
                      style={{
                        background: isSelected ? '#111827' : '#020617',
                        cursor: 'pointer',
                      }}
                      onClick={() => handleSelectPoint(p)}
                    >
                      <td style={{ padding: 8 }}>{idx + 1}</td>
                      <td style={{ padding: 8 }}>{p.address}</td>
                      <td style={{ padding: 8 }}>{getContainerLabel(p)}</td>
                      <td style={{ padding: 8 }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(p);
                          }}
                          style={{
                            padding: '0.25rem 0.6rem',
                            borderRadius: 6,
                            border: 'none',
                            background: '#3b82f6',
                            color: 'white',
                            fontSize: 12,
                            cursor: 'pointer',
                          }}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* VERTICAL RESIZE HANDLE */}
        <div
          onMouseDown={() => setIsResizingSplit(true)}
          style={{
            width: '4px',
            cursor: 'col-resize',
            background: '#111827',
            borderRadius: 999,
            flexShrink: 0,
            alignSelf: 'stretch',
          }}
        />

        {/* Map side */}
        <div
          ref={mapWrapperRef}
          style={{
            flexBasis: `${mapWidthRatio * 100}%`,
            flexGrow: 0,
            flexShrink: 0,
            minWidth: '260px',
            height: mapHeight,
            borderRadius: 8,
            overflow: 'hidden',
            border: '1px solid #1f2937',
            position: 'relative',
            background: '#020617',
          }}
        >
          <MapContainer
            key={mapKey}
            center={mapCenter}
            zoom={mapZoom}
            style={{ width: '100%', height: '100%' }}
            scrollWheelZoom
          >
            {mapStyle === 'standard' ? (
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
            ) : (
              <TileLayer
                attribution="Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              />
            )}

            {pointsWithCoords.map((p) => {
              const pos: LatLngExpression = [
                p.latitude as number,
                p.longitude as number,
              ];
              const colors = getPointColors(p, colorConfig);
              const isSelected = p.id === selectedPointId;
              const icon = createPinIcon(colors, isSelected);

              return (
                <Marker
                  key={p.id}
                  position={pos}
                  icon={icon}
                  eventHandlers={{
                    click: () => handleSelectPoint(p),
                  }}
                />
              );
            })}
          </MapContainer>

          {/* Legend */}
          <div
            style={{
              position: 'absolute',
              right: 12,
              bottom: 18,
              background: 'rgba(15,23,42,0.9)',
              padding: '0.5rem 0.75rem',
              borderRadius: 8,
              fontSize: 11,
              color: '#e5e7eb',
            }}
          >
            <div style={{ fontWeight: 500, marginBottom: 4 }}>
              Container types
            </div>
            {[
              { label: 'matavfall', color: colorConfig.matavfall },
              { label: 'restavfall', color: colorConfig.restavfall },
              { label: 'papir', color: colorConfig.papir },
              { label: 'glass', color: colorConfig.glass },
              { label: 'hageavfall', color: colorConfig.hageavfall },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 2,
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '999px',
                    background: item.color,
                    display: 'inline-block',
                  }}
                />
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          {/* HORIZONTAL RESIZE HANDLE */}
          <div
            onMouseDown={() => setIsResizingHeight(true)}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 6,
              cursor: 'row-resize',
              background: 'rgba(148,163,184,0.25)',
            }}
          />
        </div>
      </div>

      <input
        type="file"
        accept=".csv"
        ref={fileInputRef}
        style={{ display: 'none' }}
        onChange={handleImportFile}
      />

      {/* MODAL */}
      <RoutePointModal
        isOpen={isModalOpen}
        point={editingPoint}
        onClose={handleCloseModal}
        onSave={handleSavePoint}
      />
    </div>
  );
};

export default RouteVariantPointsPage;
