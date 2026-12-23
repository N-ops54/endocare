
import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowLeft, Check, ChevronDown, Clock, FileImage, FilePlus2, FileText, Mic, MicOff, Printer, RefreshCw, Save, Search, Stethoscope, Upload, UserRound, Wifi, WifiOff } from 'lucide-react';
import {
    hisFetch,
    getCurrentEmployeeId,
    getRoleFromEmployeeId
} from './utils/hisAuth.js';
const STORE = 'endocare_reports_v2';

// '/endocare' (from vite.config.js base)
const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

const normalizeProcedure = (procedure = '') =>
    (/colonoscopy/i.test(procedure) ? 'Colonoscopy' : 'Upper GI Endoscopy');

const empty = (order) => {
    const proc = normalizeProcedure(order.procedure);

    return {
        orderId: order.orderId,
        patientId: order.patientId,
        patientName: order.patientName || '',
        age: order.age || '',
        gender: order.gender || '',
        orderedBy: order.orderedBy || '',
        orderDateTime: order.orderDateTime || '',
        department: order.department || 'Gastroenterology and Hepatology',
        procedure: proc,
        indication: order.indication || '',
        sedation: 'MAC',
        instrument: proc === 'Colonoscopy' ? 'Video Colonoscope' : 'Video Gastroscope',
        preparation: proc === 'Colonoscopy' ? 'BBPS - ' : '',
        analCanal: '',
        terminalIleum: '',
        biopsy: '',
        impression: '',
        advice: '',
        doctorName: '',
        images: [],
        status: 'Draft',
        updatedAt: new Date().toISOString(),
        finalized: false
    };
};

const sections = {
    'Upper GI Endoscopy': [
        {
            title: 'Procedure details',
            fields: [
                ['Sedation', 'sedation', 'text'],
                ['Scope used', 'instrument', 'text']
            ]
        },
        {
            title: 'Endoscopic findings',
            fields: [
                ['Esophagus', 'esophagus', 'textarea'],
                ['Stomach – fundus', 'fundus', 'textarea'],
                ['Stomach – body', 'body', 'textarea'],
                ['Stomach – antrum', 'antrum', 'textarea'],
                ['D1', 'd1', 'textarea'],
                ['D2', 'd2', 'textarea']
            ]
        },
        {
            title: 'Clinical conclusion',
            fields: [
                ['Biopsy', 'biopsy', 'textarea'],
                ['Impression', 'impression', 'textarea'],
                ['Advice', 'advice', 'textarea']
            ]
        }
    ],

    'Colonoscopy': [
        {
            title: 'Procedure details',
            fields: [
                ['Sedation', 'sedation', 'text'],
                ['Scope used', 'instrument', 'text'],
                ['Preparation (BBPS)', 'preparation', 'text']
            ]
        },
        {
            title: 'Endoscopic findings',
            fields: [
                ['Anal canal', 'analCanal', 'textarea'],
                ['Sigmoid colon', 'sigmoid', 'textarea'],
                ['Rectum', 'rectum', 'textarea'],
                ['Descending colon', 'descending', 'textarea'],
                ['Transverse colon', 'transverse', 'textarea'],
                ['Ascending colon', 'ascending', 'textarea'],
                ['Cecum / Ileocecal junction', 'cecum', 'textarea'],
                ['Terminal ileum', 'terminalIleum', 'textarea']
            ]
        },
        {
            title: 'Clinical conclusion',
            fields: [
                ['Biopsy', 'biopsy', 'textarea'],
                ['Impression', 'impression', 'textarea'],
                ['Advice', 'advice', 'textarea']
            ]
        }
    ]
};

export default function App() {
    const [orders, setOrders] = useState([]);
    const [source, setSource] = useState('loading');
    const [query, setQuery] = useState('');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const [procedureFilter, setProcedureFilter] = useState('all');
    const [active, setActive] = useState(null);
    const [report, setReport] = useState(null);
    const [saved, setSaved] = useState({});
    const [view, setView] = useState('orders');
    const [notice, setNotice] = useState('');
    const [lastRefreshed, setLastRefreshed] = useState(null);
    const [newOrderIds, setNewOrderIds] = useState([]);
    const [refreshing, setRefreshing] = useState(false);
    const [reviewMode, setReviewMode] = useState(false);
    const [listening, setListening] = useState(false);
    // Role-based screen route ('doctors' | 'technician')
    const [screen, setScreen] = useState(() => {
        if (typeof window === 'undefined') return 'doctors';
        return /\/technician\/?$/i.test(window.location.pathname) ? 'technician' : 'doctors';
    });
    // Admin/Dev rollback state
    const [rollbackOpen, setRollbackOpen] = useState(false);
    const [rollbackReason, setRollbackReason] = useState('');
    const [rollingBack, setRollingBack] = useState(false);
    // Synchronized fixed bottom horizontal scrollbar state
    const tableWrapRef = useRef(null);
    const fixedHScrollRef = useRef(null);
    const [hScrollWidth, setHScrollWidth] = useState(0);
    // HIS Authentication state
    const [currentUser, setCurrentUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [authError, setAuthError] = useState('');

    const recognition = useRef(null);
    const fileRef = useRef(null);
    const previousOrderIds = useRef(null);

    // Normalized role helpers derived from PostgreSQL roles array
    const userRoles = useMemo(
        () => Array.isArray(currentUser?.roles)
            ? currentUser.roles.map(role => String(role).trim().toLowerCase())
            : [],
        [currentUser]
    );

    const isDoctor = userRoles.includes('doctor');
    const isAdmin = userRoles.includes('administrator');
    const canFinalize = isDoctor && screen === 'doctors';

    // --------------------------------------------------
    // 1. LOAD ORDERS FROM METAFLO / DEMO API
    // --------------------------------------------------

    const load = async (filters = {}) => {
        setRefreshing(true);

        try {
            const startDate = filters.fromDate ?? fromDate;
            const endDate = filters.toDate ?? toDate;

            const params = new URLSearchParams();

            if (startDate) params.set('from_date', startDate);
            if (endDate) params.set('to_date', endDate);

            const r = await hisFetch(
                `${API_BASE}/api/orders` +
                (params.toString() ? '?' + params.toString() : '')
            );

            const d = await r.json();

            if (!r.ok) {
                throw Error(d.error || 'Unable to load orders');
            }

            const incoming = Array.isArray(d.orders) ? d.orders : [];

            const unique = [
                ...new Map(
                    incoming
                        .filter(o => o.orderId || o.order_id)
                        .map(o => [
                            String(o.orderId ?? o.order_id),
                            o
                        ])
                ).values()
            ];

            const ids = unique.map(
                o => String(o.orderId ?? o.order_id)
            );

            if (previousOrderIds.current !== null) {
                setNewOrderIds(
                    ids.filter(id => !previousOrderIds.current.has(id))
                );
            }

            previousOrderIds.current = new Set(ids);

            setOrders(unique);
            setSource(d.source || 'demo');
            setLastRefreshed(new Date());

        } catch (error) {
            console.error('Unable to refresh orders:', error);
            setSource('offline');

        } finally {
            setRefreshing(false);
        }
    };

    // --------------------------------------------------
    // 2. LOAD SAVED REPORTS
    // PostgreSQL first, localStorage fallback
    // --------------------------------------------------

    const loadSavedReports = async () => {
        let localSaved = {};

        try {
            localSaved = JSON.parse(
                localStorage.getItem(STORE) || '{}'
            );
        } catch {
            localSaved = {};
        }

        setSaved(localSaved);

        try {
            const response = await hisFetch(`${API_BASE}/api/reports`);

            if (!response.ok) {
                throw new Error('Unable to load PostgreSQL reports');
            }

            const data = await response.json();

            const databaseSaved = {};

            (Array.isArray(data.reports) ? data.reports : [])
                .forEach(item => {
                    if (item?.orderId) {
                        databaseSaved[String(item.orderId)] = item;
                    }
                });

            const merged = {
                ...localSaved,
                ...databaseSaved
            };

            setSaved(merged);

            localStorage.setItem(
                STORE,
                JSON.stringify(merged)
            );

        } catch (error) {
            console.warn(
                'PostgreSQL report history unavailable; using browser drafts:',
                error
            );
        }
    };

    // Authenticate through the backend before loading protected data.
    useEffect(() => {
        let cancelled = false;

        const initializeApp = async () => {
            setAuthLoading(true);
            setAuthError('');

            const employeeId = getCurrentEmployeeId();

            // If a readable cookie exists, validate its prefix early.
            // If no readable cookie exists, still call /api/auth/me so an
            // HttpOnly HIS session cookie can be verified server-side.
            if (employeeId) {
                const roleFromId = getRoleFromEmployeeId(employeeId);

                if (!roleFromId) {
                    if (!cancelled) {
                        setAuthError(
                            'Your HIS employee ID does not have an authorized ENDOCARE role.'
                        );
                        setAuthLoading(false);
                    }
                    return;
                }
            }

            try {
                const response = await hisFetch(`${API_BASE}/api/auth/me`);
                const data = await response.json();

                if (!response.ok || !data.authenticated || !data.user) {
                    throw new Error(
                        data.error || 'Unable to verify your HIS identity.'
                    );
                }

                if (cancelled) return;

                const normalizedRoles = Array.isArray(data.user.roles)
                    ? data.user.roles.map(role => String(role).trim().toLowerCase())
                    : [];

                setCurrentUser({
                    ...data.user,
                    roles: normalizedRoles
                });

                // Redirect to role-based screen (/endocare/doctors or /endocare/technician)
                const hasDoctor = normalizedRoles.includes('doctor');
                const hasAdmin = normalizedRoles.includes('administrator');
                const hasTech = normalizedRoles.includes('technician');

                const currentPath = window.location.pathname;
                const onTechRoute = /\/technician\/?$/i.test(currentPath);
                const onDoctorsRoute = /\/doctors\/?$/i.test(currentPath);

                let targetScreen = 'doctors';
                if (!hasDoctor && !hasAdmin && hasTech) {
                    targetScreen = 'technician';
                } else if (onTechRoute) {
                    targetScreen = 'technician';
                } else if (onDoctorsRoute) {
                    targetScreen = 'doctors';
                } else {
                    targetScreen = hasDoctor || hasAdmin ? 'doctors' : 'technician';
                }

                setScreen(targetScreen);
                const targetPath = `${API_BASE}/${targetScreen}`;
                if (currentPath !== targetPath) {
                    window.history.replaceState({}, '', targetPath);
                }

                // Load protected data only after backend authentication succeeds.
                await Promise.all([
                    load(),
                    loadSavedReports()
                ]);
            } catch (error) {
                console.error('ENDOCARE authentication failed:', error);

                if (!cancelled) {
                    setAuthError(
                        error.message || 'Authentication failed. Please sign in through HIS.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setAuthLoading(false);
                }
            }
        };

        initializeApp();

        return () => {
            cancelled = true;
        };
    }, []);

    // --------------------------------------------------
    // 3. FILTER ORDERS
    // --------------------------------------------------

    const filtered = useMemo(
        () => orders
            .filter(o =>
                `${o.patientName} ${o.patientId} ${o.orderId}`
                    .toLowerCase()
                    .includes(query.toLowerCase())
            )
            .filter(o => {
                const day = String(o.orderDateTime || '').slice(0, 10);

                return (
                    (!fromDate || day >= fromDate) &&
                    (!toDate || day <= toDate)
                );
            })
            .filter(o =>
                procedureFilter === 'all' ||
                (
                    procedureFilter === 'ugie'
                        ? /upper\s*gi|ugie|ugi/i.test(o.procedure || '')
                        : /colonoscopy/i.test(o.procedure || '')
                )
            )
            .sort(
                (a, b) =>
                    new Date(b.orderDateTime).getTime() -
                    new Date(a.orderDateTime).getTime()
            ),
        [orders, query, fromDate, toDate, procedureFilter]
    );

    // --------------------------------------------------
    // 4. OPEN REPORT
    // Retrieve PostgreSQL report first
    // --------------------------------------------------

    const openOrder = async (order) => {
        if (!order) return;

        try {
            const orderId = String(
                order.orderId ?? order.order_id ?? ''
            );

            let activeOrder = {
                ...order,
                orderId,
                patientId: order.patientId ?? order.patient_id ?? '',
                patientName: order.patientName ?? order.patient_name ?? 'Patient',
                age: order.age ?? order.patient_age ?? '',
                gender: order.gender ?? order.patient_gender ?? '',
                orderedBy: order.orderedBy ?? order.ordered_by_name ?? order.ordered_by ?? '',
                orderDateTime: order.orderDateTime ?? order.order_datetime ?? new Date().toISOString(),
                procedure: /colon/i.test(
                    String(order.procedure ?? order.service_name ?? '')
                )
                    ? 'Colonoscopy'
                    : 'Upper GI Endoscopy',
                department: order.department ?? order.department_name ?? 'Gastroenterology and Hepatology'
            };

            // Hydrate patient gender from MetaFLO patient GET API if missing
            if (!String(activeOrder.gender || '').trim() && activeOrder.patientId) {
                try {
                    const patientRes = await hisFetch(
                        `${API_BASE}/api/patients/${encodeURIComponent(activeOrder.patientId)}`
                    );
                    if (patientRes.ok) {
                        const patientData = await patientRes.json();
                        const fetchedGender = patientData?.patient?.gender || '';
                        if (fetchedGender) {
                            activeOrder = { ...activeOrder, gender: fetchedGender };
                        }
                    }
                } catch (patientError) {
                    console.warn('Unable to fetch patient gender from MetaFLO:', patientError);
                }
            }

            const allSaved = JSON.parse(
                localStorage.getItem(STORE) || '{}'
            );

            let old = allSaved[orderId] || null;

            try {
                const response = await hisFetch(
                    `${API_BASE}/api/reports/order/${encodeURIComponent(orderId)}`
                );

                if (response.ok) {
                    const data = await response.json();

                    if (data.report) {
                        old = data.report;
                    }

                } else if (response.status !== 404) {
                    throw new Error(
                        'Could not retrieve the saved report from PostgreSQL'
                    );
                }

            } catch (databaseError) {
                console.warn(
                    'Using local report fallback:',
                    databaseError
                );
            }

            const defaults = empty(activeOrder);

            const restored = old
                ? {
                    ...defaults,
                    ...old,
                    orderId,

                    patientId:
                        old.patientId ?? activeOrder.patientId,

                    patientName:
                        old.patientName ?? activeOrder.patientName,

                    procedure:
                        /colon/i.test(
                            String(old.procedure || activeOrder.procedure)
                        )
                            ? 'Colonoscopy'
                            : 'Upper GI Endoscopy',

                    sedation: old.sedation || defaults.sedation,
                    instrument: old.instrument || defaults.instrument,
                    preparation: old.preparation || defaults.preparation,

                    images: Array.isArray(old.images)
                        ? old.images.slice(0, 6)
                        : []
                }
                : defaults;

            setActive(activeOrder);
            setReport(restored);

            setReviewMode(
                restored.status === 'marked_for_review' ||
                restored.finalized === true
            );

            setView('editor');

            setNotice(
                restored.status === 'marked_for_review'
                    ? 'This report is marked for review.'
                    : old
                        ? 'Recovered saved report'
                        : ''
            );

        } catch (error) {
            console.error('Unable to open report:', error);

            setNotice(
                'This saved report could not be opened.'
            );
        }
    };

    // --------------------------------------------------
    // 5. UPDATE REPORT FIELD
    // --------------------------------------------------

    const update = (key, value) => {
        setReport(p => ({
            ...p,
            [key]: value,
            updatedAt: new Date().toISOString()
        }));
    };

    // --------------------------------------------------
    // 6. SAVE REPORT TO LOCAL STORAGE + POSTGRESQL
    // --------------------------------------------------

    const persistDraft = async (draft = report) => {
        if (!draft || draft.finalized) return false;

        const updatedDraft = {
            ...draft,
            updatedAt: new Date().toISOString()
        };

        // Keep existing localStorage persistence
        try {
            const all = {
                ...JSON.parse(localStorage.getItem(STORE) || '{}'),
                [draft.orderId]: updatedDraft
            };

            localStorage.setItem(
                STORE,
                JSON.stringify(all)
            );

            setSaved(all);

        } catch (error) {
            console.error(
                'Browser draft persistence failed:',
                error
            );
        }

        // Save to PostgreSQL
        try {
            const response = await hisFetch(`${API_BASE}/api/reports/draft`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    report: updatedDraft
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || 'PostgreSQL save failed'
                );
            }

            setNotice('Draft saved to PostgreSQL');

            return true;

        } catch (error) {
            console.error(
                'PostgreSQL draft save failed:',
                error
            );

            setNotice(
                'Draft saved on this device; database sync unavailable'
            );

            return false;
        }
    };

    // --------------------------------------------------
    // 7. AUTOMATIC DRAFT SAVE
    // --------------------------------------------------

    useEffect(() => {
        if (!report || view !== 'editor' || report.finalized) {
            return;
        }

        const timer = setTimeout(() => {
            persistDraft(report);
        }, 700);

        return () => clearTimeout(timer);

    }, [report, view]);

    // --------------------------------------------------
    // 8. PAGE CLOSE FALLBACK
    // Retain existing localStorage behaviour
    // --------------------------------------------------

    useEffect(() => {
        const flush = () => {
            if (
                report &&
                view === 'editor' &&
                !report.finalized
            ) {
                try {
                    const all = {
                        ...JSON.parse(localStorage.getItem(STORE) || '{}'),
                        [report.orderId]: report
                    };

                    localStorage.setItem(
                        STORE,
                        JSON.stringify(all)
                    );

                } catch (error) {
                    console.error(
                        'Unable to flush draft:',
                        error
                    );
                }
            }
        };

        window.addEventListener('pagehide', flush);
        document.addEventListener('visibilitychange', flush);

        return () => {
            window.removeEventListener('pagehide', flush);
            document.removeEventListener('visibilitychange', flush);
        };

    }, [report, view]);

    // --------------------------------------------------
    // 9. MANUAL SAVE DRAFT
    // --------------------------------------------------

    const save = async () => {
        const success = await persistDraft(report);

        if (success) {
            setNotice('Draft saved to PostgreSQL');
        }
    };

    // --------------------------------------------------
    // 10. VOICE TO TEXT
    // --------------------------------------------------

    const startVoice = () => {
        const SR =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        if (!SR) {
            setNotice(
                'Voice typing is not supported in this browser. Use Chrome or Edge.'
            );
            return;
        }

        if (listening) {
            recognition.current?.stop();
            setListening(false);
            return;
        }

        const rec = new SR();

        recognition.current = rec;
        rec.lang = 'en-IN';
        rec.continuous = true;
        rec.interimResults = true;

        rec.onresult = e => {
            let text = '';

            for (
                let i = e.resultIndex;
                i < e.results.length;
                i++
            ) {
                if (e.results[i].isFinal) {
                    text += e.results[i][0].transcript + ' ';
                }
            }

            if (text) {
                update(
                    'impression',
                    (report?.impression || '') +
                    (report?.impression ? ' ' : '') +
                    text.trim()
                );
            }
        };

        rec.onerror = () => {
            setListening(false);
            setNotice(
                'Microphone access or voice recognition failed.'
            );
        };

        rec.onend = () => setListening(false);

        rec.start();

        setListening(true);
        setNotice('Listening — speak your impression clearly.');
    };

    // --------------------------------------------------
    // 11. IMAGE UPLOAD
    // Existing image behaviour retained
    // --------------------------------------------------

    const addImages = e => {
        const files = [...(e.target.files || [])]
            .filter(file => file.type.startsWith('image/'));

        const currentCount = (report?.images || []).length;

        const availableSlots = Math.max(
            0,
            6 - currentCount
        );

        const acceptedFiles = files.slice(
            0,
            availableSlots
        );

        if (files.length > availableSlots) {
            setNotice(
                availableSlots === 0
                    ? 'Maximum of 6 images allowed per report. Remove an image to add another.'
                    : `Only ${availableSlots} more image(s) can be added. Maximum is 6 per report.`
            );
        }

        acceptedFiles.forEach(file => {
            const reader = new FileReader();

            reader.onload = () => setReport(p => {
                if (!p || (p.images || []).length >= 6) {
                    return p;
                }

                return {
                    ...p,
                    images: [
                        ...(p.images || []),
                        {
                            name: file.name,
                            caption: '',
                            data: reader.result
                        }
                    ],
                    updatedAt: new Date().toISOString()
                };
            });

            reader.readAsDataURL(file);
        });

        e.target.value = '';
    };

    const moveImage = (index, direction) => {
        const images = [...(report.images || [])];

        const target = index + direction;

        if (target < 0 || target >= images.length) {
            return;
        }

        [images[index], images[target]] =
            [images[target], images[index]];

        update('images', images);
    };

    // --------------------------------------------------
    // 12. REPORT VALIDATION
    // --------------------------------------------------

    const validationErrors = () => {
        const errors = [];

        if (!report.indication?.trim()) {
            errors.push('Indication for procedure');
        }

        const findingKeys =
            report.procedure === 'Colonoscopy'
                ? [
                    'analCanal',
                    'sigmoid',
                    'rectum',
                    'descending',
                    'transverse',
                    'ascending',
                    'cecum',
                    'terminalIleum'
                ]
                : [
                    'esophagus',
                    'fundus',
                    'body',
                    'antrum',
                    'd1',
                    'd2'
                ];

        if (!findingKeys.some(key => report[key]?.trim())) {
            errors.push('At least one endoscopic finding');
        }

        if (!report.impression?.trim()) {
            errors.push('Impression');
        }

        return errors;
    };

    // --------------------------------------------------
    // 13. MARK FOR REVIEW
    // --------------------------------------------------

    const markForReview = async () => {
        const reviewed = {
            ...report,
            status: 'marked_for_review',
            markedForReviewAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        setReport(reviewed);
        setReviewMode(true);

        await persistDraft(reviewed);

        setNotice('Marked for Review and saved.');
    };

    // --------------------------------------------------
    // 14. SAVE FINALIZED REPORT
    // --------------------------------------------------

    const persistReportStatus = async (finalReport) => {
        try {
            const response = await hisFetch(`${API_BASE}/api/reports/draft`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    report: finalReport
                })
            });

            const data = await response.json();

            if (!response.ok) {
                const error = new Error(
                    data.error || 'Unable to save report status'
                );
                error.status = response.status;
                throw error;
            }

            const all = {
                ...JSON.parse(localStorage.getItem(STORE) || '{}'),
                [finalReport.orderId]: finalReport
            };

            localStorage.setItem(
                STORE,
                JSON.stringify(all)
            );

            setSaved(all);

            return { ok: true };

        } catch (error) {
            console.error(
                'Final report database save failed:',
                error
            );

            if (error.status === 401 || error.status === 403 || error.status === 409) {
                return {
                    ok: false,
                    rejected: true,
                    status: error.status,
                    error: error.message
                };
            }

            // Preserve the existing local fallback for transient network/server errors
            try {
                const all = {
                    ...JSON.parse(localStorage.getItem(STORE) || '{}'),
                    [finalReport.orderId]: finalReport
                };

                localStorage.setItem(
                    STORE,
                    JSON.stringify(all)
                );

                setSaved(all);

            } catch {
                // Browser storage may also be unavailable
            }

            return { ok: false, rejected: false, error: error.message };
        }
    };

    const finalize = async () => {
        if (!canFinalize) {
            setNotice('Only doctors on the Doctors screen can finalize reports.');
            return;
        }

        const errors = validationErrors();

        if (errors.length) {
            setReviewMode(false);

            setNotice(
                `Complete required sections before finalizing: ${errors.join(', ')}.`
            );

            return;
        }

        const final = {
            ...report,
            status: 'finalized',
            finalized: true,
            finalizedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        const result = await persistReportStatus(final);

        if (result.rejected) {
            setNotice(
                result.error || 'You are not authorized to finalize this report.'
            );
            return;
        }

        setReport(final);
        setReviewMode(true);

        setNotice(
            result.ok
                ? 'Report finalized and saved to PostgreSQL. Use Print / Save PDF to export.'
                : 'Report finalized on this device; PostgreSQL sync failed.'
        );
    };

    // --------------------------------------------------
    // 14b. ADMIN / DEV ROLLBACK FINALIZED REPORT
    // --------------------------------------------------

    const rollbackReport = async () => {
        if (!isAdmin || !report?._dbReportId) return;

        const reason = rollbackReason.trim();
        if (!reason) {
            setNotice('Please enter a rollback reason before reopening this report.');
            return;
        }

        setRollingBack(true);
        try {
            const response = await hisFetch(
                `${API_BASE}/api/reports/${encodeURIComponent(report._dbReportId)}/rollback`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ reason })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Unable to roll back finalized report.');
            }

            const reopened = {
                ...report,
                ...(data.report || {}),
                status: 'draft',
                finalized: false
            };

            setReport(reopened);
            setReviewMode(false);
            setRollbackOpen(false);
            setRollbackReason('');

            try {
                const all = {
                    ...JSON.parse(localStorage.getItem(STORE) || '{}'),
                    [reopened.orderId]: reopened
                };
                localStorage.setItem(STORE, JSON.stringify(all));
                setSaved(all);
            } catch {
                // ignore storage errors
            }

            setNotice('Report rolled back to draft. Original finalized version preserved in audit history.');
        } catch (error) {
            console.error('Rollback failed:', error);
            setNotice(error.message || 'Rollback failed.');
        } finally {
            setRollingBack(false);
        }
    };

    // Synchronize fixed bottom horizontal scrollbar with Orders table
    useEffect(() => {
        if (view !== 'orders') {
            setHScrollWidth(0);
            return;
        }

        const wrap = tableWrapRef.current;
        if (!wrap) return;

        const measure = () => {
            const hasOverflow = wrap.scrollWidth > wrap.clientWidth + 1;
            setHScrollWidth(hasOverflow ? wrap.scrollWidth : 0);
        };

        measure();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        ro?.observe(wrap);
        window.addEventListener('resize', measure);

        return () => {
            ro?.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [view, filtered.length, orders.length]);

    // --------------------------------------------------
    // 15. PRINT
    // --------------------------------------------------

    const print = () => window.print();

    // --------------------------------------------------
    // 16. APPLICATION UI
    // Existing UI and report layout retained
    // --------------------------------------------------

    if (authLoading) {
        return (
            <div className="app-shell">
                <main className="main" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
                    <div className="panel" style={{ padding: '32px', textAlign: 'center' }}>
                        <h2>Verifying HIS login…</h2>
                        <p>Please wait while ENDOCARE verifies your employee identity.</p>
                    </div>
                </main>
            </div>
        );
    }

    if (authError) {
        return (
            <div className="app-shell">
                <main className="main" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
                    <div className="panel" style={{ padding: '32px', textAlign: 'center', maxWidth: '480px' }}>
                        <h2>Unable to access ENDOCARE</h2>
                        <p>{authError}</p>
                        <button className="primary-btn" onClick={() => window.location.reload()}>
                            Retry
                        </button>
                    </div>
                </main>
            </div>
        );
    }

    return <div className="app-shell">
        <aside className="sidebar">
            <div className="brand">
                <div className="brand-mark">
                    <Stethoscope size={21} />
                </div>
                <div>
                    <b>ENDOCARE</b>
                    <small>Clinical reporting</small>
                </div>
            </div>

            <div className="nav-label">WORKSPACE</div>

            <button
                className={`nav-item ${view === 'orders' ? 'selected' : ''}`}
                onClick={() => setView('orders')}
            >
                <Activity size={17} />
                Live orders
                <span>{orders.length}</span>
            </button>

            <button
                className={`nav-item ${view === 'history' ? 'selected' : ''}`}
                onClick={() => {
                    loadSavedReports();
                    setView('history');
                }}
            >
                <FileText size={17} />
                Report history
            </button>

            <div className="side-bottom">
                <div className="connection">
                    <span className={`dot ${source === 'offline' ? 'off' : ''}`}></span>

                    <div>
                        <b>
                            {source === 'metaflo'
                                ? 'Metaflo connected'
                                : source === 'demo'
                                    ? 'Demo data mode'
                                    : source === 'loading'
                                        ? 'Connecting…'
                                        : 'API unavailable'}
                        </b>

                        <small>
                            {source === 'metaflo'
                                ? 'Hospital order feed'
                                : source === 'demo'
                                    ? 'Sample orders shown'
                                    : 'Check backend connection'}
                        </small>
                    </div>
                </div>

                <small className="side-foot">
                    ENDOCARE · LOCAL PROTOTYPE
                </small>
            </div>
        </aside>

        <main className="main">
            <header className="topbar">
                <div>
                    <div className="crumb">
                        GASTROENTEROLOGY <span>/</span> {
                            view === 'editor'
                                ? 'CLINICAL REPORT'
                                : view === 'history'
                                    ? 'REPORT HISTORY'
                                    : source === 'metaflo'
                                        ? 'HOSPITAL ORDERS'
                                        : 'MOCK ORDERS'
                        }
                    </div>

                    <h1>
                        {view === 'editor'
                            ? 'Clinical report'
                            : view === 'history'
                                ? 'Report history'
                                : 'Endoscopy workspace'}
                    </h1>
                </div>

                <div className="top-actions">
                    <span className="today">
                        <Clock size={14} />
                        {new Date().toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                        })}
                    </span>

                    <button
                        className="icon-btn"
                        title="Refresh orders"
                        onClick={() => load()}
                        disabled={refreshing}
                    >
                        <RefreshCw
                            size={17}
                            className={refreshing ? 'spin' : ''}
                        />
                    </button>

                    <div className="avatar" title={`${currentUser?.name || currentUser?.employeeId || "HIS user"} · ${userRoles.length ? userRoles.join(', ') : "user"}`}>{String(currentUser?.name || currentUser?.employeeId || "DR").trim().slice(0, 2).toUpperCase()}</div>
                </div>
            </header>

            {view === 'orders' && <>
                <section className="welcome-row">
                    <div>
                        <h2>Procedure queue</h2>
                        <p>Orders received from the hospital information system</p>
                    </div>

                    <span className="live-pill">
                        <i />
                        {source === 'metaflo' ? 'HOSPITAL FEED' : 'MOCK DATA'}
                    </span>
                </section>

                <div className="stats">
                    <div className="stat">
                        <span>Today's orders</span>
                        <b>
                            {orders.filter(o =>
                                String(o.orderDateTime || '').slice(0, 10) ===
                                new Date().toLocaleDateString('en-CA')
                            ).length}
                        </b>
                        <small>Endoscopy department</small>
                    </div>

                    <div className="stat">
                        <span>Drafts in progress</span>
                        <b>
                            {orders.filter(o =>
                                saved[o.orderId] &&
                                !saved[o.orderId].finalized
                            ).length}
                        </b>
                        <small>Saved reports</small>
                    </div>

                    <div className="stat">
                        <span>Awaiting report</span>
                        <b>
                            {orders.filter(o =>
                                !saved[o.orderId]?.finalized
                            ).length}
                        </b>
                        <small>Pending finalization</small>
                    </div>
                </div>

                <div className="panel">
                    <div className="panel-head">
                        <div>
                            <h3>Most recent procedures</h3>
                            <p>
                                Orders are sorted newest first. Filter by date or procedure.
                                {newOrderIds.length > 0
                                    ? ` ${newOrderIds.length} new order(s) since last refresh.`
                                    : ''}
                            </p>
                        </div>

                        <div className="order-filters">
                            <label>
                                From
                                <input
                                    type="date"
                                    value={fromDate}
                                    max={toDate || undefined}
                                    onChange={e => setFromDate(e.target.value)}
                                />
                            </label>

                            <label>
                                To
                                <input
                                    type="date"
                                    value={toDate}
                                    min={fromDate || undefined}
                                    onChange={e => setToDate(e.target.value)}
                                />
                            </label>

                            <button
                                className="filter-btn"
                                onClick={load}
                            >
                                Apply
                            </button>

                            <button
                                className="filter-btn clear"
                                onClick={() => {
                                    setFromDate('');
                                    setToDate('');
                                    setQuery('');
                                    setProcedureFilter('all');
                                    load({
                                        fromDate: '',
                                        toDate: ''
                                    });
                                }}
                            >
                                Clear
                            </button>

                            <label className="procedure-filter">
                                <span>Procedure</span>

                                <select
                                    className="procedure-select-control"
                                    value={procedureFilter}
                                    onChange={e => setProcedureFilter(e.target.value)}
                                    style={{
                                        appearance: 'none',
                                        WebkitAppearance: 'none',
                                        height: '36px',
                                        width: '136px',
                                        minWidth: '136px',
                                        boxSizing: 'border-box',
                                        padding: '0 30px 0 10px',
                                        border: '1px solid #e3e8ed',
                                        borderRadius: '7px',
                                        backgroundColor: '#fff',
                                        backgroundImage: 'linear-gradient(45deg,transparent 50%,#8996a3 50%),linear-gradient(135deg,#8996a3 50%,transparent 50%)',
                                        backgroundPosition: 'calc(100% - 14px) 15px,calc(100% - 9px) 15px',
                                        backgroundSize: '5px 5px,5px 5px',
                                        backgroundRepeat: 'no-repeat',
                                        color: '#526578',
                                        font: '11px "DM Sans",sans-serif',
                                        outline: 'none',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <option value="all">All procedures</option>
                                    <option value="ugie">UGIE</option>
                                    <option value="colonoscopy">Colonoscopy</option>
                                </select>
                            </label>

                            <div className="searchbox">
                                <Search size={16} />

                                <input
                                    value={query}
                                    onChange={e => setQuery(e.target.value)}
                                    placeholder="Search patient, MRD or order ID"
                                />
                            </div>
                        </div>
                    </div>

                    <div
                        className="table-wrap"
                        ref={tableWrapRef}
                        onScroll={(e) => {
                            if (fixedHScrollRef.current && fixedHScrollRef.current.scrollLeft !== e.currentTarget.scrollLeft) {
                                fixedHScrollRef.current.scrollLeft = e.currentTarget.scrollLeft;
                            }
                        }}
                    >
                        <table>
                            <thead>
                                <tr>
                                    <th>Patient</th>
                                    <th>Order ID</th>
                                    <th>Procedure</th>
                                    <th>Ordered by</th>
                                    <th>Order date & time</th>
                                    <th>Status</th>
                                    <th></th>
                                </tr>
                            </thead>

                            <tbody>
                                {filtered.map(o => <tr key={o.orderId}>
                                    <td>
                                        <div className="patient-cell">
                                            <div className="patient-avatar">
                                                <UserRound size={16} />
                                            </div>

                                            <div>
                                                <b>{o.patientName}</b>
                                                <small>
                                                    {o.patientId} · {o.age || '—'} yrs / {o.gender || '—'}
                                                </small>
                                            </div>
                                        </div>
                                    </td>

                                    <td className="mono">
                                        {o.orderId}

                                        {newOrderIds.includes(String(o.orderId)) &&
                                            <span className="new-order-badge">NEW</span>
                                        }
                                    </td>

                                    <td>{o.procedure}</td>
                                    <td>{o.orderedBy || '—'}</td>

                                    <td>
                                        {new Date(o.orderDateTime).toLocaleString('en-IN', {
                                            day: '2-digit',
                                            month: 'short',
                                            hour: '2-digit',
                                            minute: '2-digit'
                                        })}
                                    </td>

                                    <td>
                                        <span className={`status ${saved[o.orderId]?.finalized ||
                                            /finalized|completed/i.test(o.status || '')
                                            ? 'done'
                                            : saved[o.orderId]?.status === 'marked_for_review'
                                                ? 'marked-review'
                                                : saved[o.orderId] ||
                                                    /draft|review/i.test(o.status || '')
                                                    ? 'draft'
                                                    : ''
                                            }`}>
                                            {saved[o.orderId]?.finalized
                                                ? 'Finalized'
                                                : saved[o.orderId]?.status === 'marked_for_review'
                                                    ? 'Marked for Review'
                                                    : saved[o.orderId]
                                                        ? 'Draft saved'
                                                        : /finalized|completed/i.test(o.status || '')
                                                            ? 'Completed'
                                                            : /review/i.test(o.status || '')
                                                                ? 'Under review'
                                                                : /draft/i.test(o.status || '')
                                                                    ? 'Draft'
                                                                    : 'Pending'}
                                        </span>
                                    </td>

                                    <td>
                                        <button
                                            className="open-btn"
                                            onClick={() => openOrder(o)}
                                        >
                                            Open report <span>→</span>
                                        </button>
                                    </td>
                                </tr>)}
                            </tbody>
                        </table>

                        {filtered.length === 0 &&
                            <div className="empty">
                                No matching orders found.
                            </div>
                        }
                    </div>

                    <div className="panel-foot">
                        Showing {filtered.length} of {orders.length} unique orders

                        <span>
                            {lastRefreshed
                                ? `Last refreshed: ${lastRefreshed.toLocaleTimeString('en-IN', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    second: '2-digit'
                                })}`
                                : 'Not refreshed yet'}
                            {' · '}
                            Data source: {
                                source === 'metaflo'
                                    ? 'Amrita MetaFLO API'
                                    : source === 'demo'
                                        ? 'Illustrative mock orders'
                                        : 'Unavailable'
                            }
                        </span>
                    </div>
                </div>

                {hScrollWidth > 0 && (
                    <div
                        className="fixed-hscroll"
                        ref={fixedHScrollRef}
                        aria-label="Horizontal scroll"
                        onScroll={(e) => {
                            if (tableWrapRef.current && tableWrapRef.current.scrollLeft !== e.currentTarget.scrollLeft) {
                                tableWrapRef.current.scrollLeft = e.currentTarget.scrollLeft;
                            }
                        }}
                    >
                        <div style={{ width: `${hScrollWidth}px`, height: '1px' }} />
                    </div>
                )}
            </>}

            {view === 'history' &&
                <div className="panel history-panel">
                    <div className="panel-head">
                        <div>
                            <h3>Saved reports</h3>
                            <p>
                                Drafts and finalized reports saved in PostgreSQL and this browser
                            </p>
                        </div>
                    </div>

                    {Object.values(saved).length === 0
                        ? <div className="empty">
                            No reports saved yet. Open a procedure from Live orders to begin.
                        </div>
                        : Object.values(saved)
                            .sort((a, b) =>
                                new Date(b.updatedAt || 0) -
                                new Date(a.updatedAt || 0)
                            )
                            .map(r => <div
                                className="history-row"
                                key={r.orderId}
                            >
                                <div className="history-icon">
                                    <FileText size={18} />
                                </div>

                                <div>
                                    <b>
                                        {r.patientId || '—'} · {r.procedure || 'Endoscopy'}
                                    </b>

                                    <small>
                                        {r.orderId} · Updated {
                                            r.updatedAt
                                                ? new Date(r.updatedAt).toLocaleString()
                                                : '—'
                                        }
                                    </small>
                                </div>

                                <span className={`status ${r.finalized
                                    ? 'done'
                                    : r.status === 'marked_for_review'
                                        ? 'marked-review'
                                        : 'draft'
                                    }`}>
                                    {r.finalized
                                        ? 'Finalized'
                                        : r.status === 'marked_for_review'
                                            ? 'Marked for Review'
                                            : 'Draft'}
                                </span>

                                <button
                                    className="open-btn"
                                    onClick={() =>
                                        openOrder(
                                            orders.find(
                                                x => String(x.orderId) === String(r.orderId)
                                            ) || r
                                        )
                                    }
                                >
                                    Open →
                                </button>
                            </div>)
                    }
                </div>
            }

            {view === 'editor' && report && active &&
                <>
                    <div className="editor-toolbar">
                        <button
                            className="back-btn"
                            onClick={() => {
                                persistDraft(report);
                                setView('orders');
                            }}
                        >
                            <ArrowLeft size={16} />
                            Back to orders
                        </button>

                        <div className="toolbar-right">
                            <span className="save-state">
                                {notice || 'Autosaved on this device'}
                            </span>

                            <button
                                className="secondary-btn"
                                onClick={save}
                                disabled={report.finalized}
                            >
                                <Save size={15} />
                                Save draft
                            </button>

                            {!reviewMode &&
                                <button
                                    className="secondary-btn review-btn"
                                    onClick={markForReview}
                                    disabled={report.finalized}
                                >
                                    <FileText size={15} />
                                    Mark for Review
                                </button>
                            }

                            {reviewMode && !report.finalized &&
                                <button
                                    className="secondary-btn"
                                    onClick={() => {
                                        setReviewMode(false);
                                        setNotice('Review mode closed. You can continue editing.');
                                    }}
                                >
                                    Review / Edit
                                </button>
                            }

                            <button
                                className="primary-btn"
                                onClick={print}
                            >
                                <Printer size={15} />
                                Print / Save PDF
                            </button>

                            {reviewMode && canFinalize &&
                                <button
                                    className="primary-btn approve-btn"
                                    onClick={finalize}
                                    disabled={report.finalized}
                                >
                                    <Check size={15} />
                                    Finalize
                                </button>
                            }

                            {isAdmin && report.finalized && report._dbReportId &&
                                <button
                                    className="secondary-btn"
                                    onClick={() => setRollbackOpen(v => !v)}
                                    disabled={rollingBack}
                                >
                                    Rollback (Reopen)
                                </button>
                            }
                        </div>
                    </div>

                    {isAdmin && report.finalized && rollbackOpen &&
                        <div className="review-checklist">
                            <b>Rollback finalized report (Admin / Dev only)</b>
                            <p>The original finalized version and audit history will be preserved. A reason is required.</p>
                            <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                                <input
                                    className="text-field"
                                    style={{ flex: '1 1 280px', marginBottom: 0 }}
                                    value={rollbackReason}
                                    onChange={e => setRollbackReason(e.target.value)}
                                    placeholder="Enter rollback reason (required)"
                                />
                                <button
                                    className="primary-btn"
                                    onClick={rollbackReport}
                                    disabled={rollingBack || !rollbackReason.trim()}
                                >
                                    {rollingBack ? 'Rolling back…' : 'Confirm Rollback'}
                                </button>
                                <button
                                    className="secondary-btn"
                                    onClick={() => {
                                        setRollbackOpen(false);
                                        setRollbackReason('');
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    }

                    {reviewMode &&
                        <div className="review-checklist">
                            <b>Pre-approval checklist</b>

                            {validationErrors().length
                                ? <p className="validation-warning">
                                    Please complete: {validationErrors().join(' · ')}
                                </p>
                                : <p className="validation-success">
                                    Required report sections are complete. Inspect the full report below before approval.
                                </p>
                            }

                            <small>
                                Approval locks this report from further editing.
                                Confirm all clinical details and image captions before proceeding.
                            </small>
                        </div>
                    }

                    <div className={`editor-layout ${reviewMode ? 'review-mode' : ''}`}>
                        <section className="form-column">
                            <div className="form-card">
                                <div className="form-title">
                                    <div>
                                        <span className="eyebrow">REPORT COMPOSER</span>
                                        <h2>Clinical report</h2>
                                        <p>
                                            Prefilled structure with doctor-editable clinical content
                                        </p>
                                    </div>

                                    <span className="template-version">
                                        Template v1.0
                                    </span>
                                </div>

                                <label className="field-label">
                                    Procedure template
                                </label>

                                <div className="select-wrap">
                                    <select
                                        value={normalizeProcedure(report.procedure)}
                                        onChange={e => {
                                            const nextProc = e.target.value;

                                            setReport(p => ({
                                                ...p,
                                                procedure: nextProc,

                                                instrument:
                                                    p.instrument === 'Video Gastroscope' ||
                                                        p.instrument === 'Video Colonoscope' ||
                                                        !p.instrument
                                                        ? nextProc === 'Colonoscopy'
                                                            ? 'Video Colonoscope'
                                                            : 'Video Gastroscope'
                                                        : p.instrument,

                                                preparation:
                                                    nextProc === 'Colonoscopy' && !p.preparation
                                                        ? 'BBPS - '
                                                        : p.preparation,

                                                updatedAt: new Date().toISOString()
                                            }));
                                        }}
                                    >
                                        <option>Upper GI Endoscopy</option>
                                        <option>Colonoscopy</option>
                                    </select>

                                    <ChevronDown size={16} />
                                </div>

                                <label className="field-label">
                                    Indication for procedure
                                </label>

                                <input
                                    className="text-field"
                                    value={report.indication || ''}
                                    onChange={e => update('indication', e.target.value)}
                                    placeholder="Enter indication"
                                />

                                <div className="section-divider">
                                    <span>PROCEDURE & FINDINGS</span>
                                </div>

                                {sections[normalizeProcedure(report.procedure)]
                                    .map((section, i) =>
                                        <div
                                            className="clinical-section"
                                            key={section.title}
                                        >
                                            <div className="section-heading">
                                                <span className="section-number">
                                                    {String(i + 1).padStart(2, '0')}
                                                </span>

                                                <h3>{section.title}</h3>
                                            </div>

                                            <div className="fields-grid">
                                                {section.fields.map(([label, key, type]) =>
                                                    <div
                                                        className={`field ${type === 'textarea' ? 'wide' : ''}`}
                                                        key={key}
                                                    >
                                                        <label>{label}</label>

                                                        {type === 'textarea'
                                                            ? <textarea
                                                                rows={
                                                                    key === 'impression' ||
                                                                        key === 'advice'
                                                                        ? 3
                                                                        : 2
                                                                }
                                                                value={report[key] || ''}
                                                                onChange={e =>
                                                                    update(key, e.target.value)
                                                                }
                                                                placeholder={`Enter ${label.toLowerCase()}…`}
                                                                disabled={report.finalized}
                                                            />
                                                            : <input
                                                                value={report[key] || ''}
                                                                onChange={e =>
                                                                    update(key, e.target.value)
                                                                }
                                                                placeholder={`Enter ${label.toLowerCase()}`}
                                                                disabled={report.finalized}
                                                            />
                                                        }
                                                    </div>
                                                )}
                                            </div>

                                            {section.title === 'Clinical conclusion' &&
                                                <div className="voice-row">
                                                    <div>
                                                        <b>Voice to text · Impression</b>
                                                        <small>
                                                            Speak to dictate directly into the impression field (English - India)
                                                        </small>
                                                    </div>

                                                    <button
                                                        className={`voice-btn ${listening ? 'recording' : ''}`}
                                                        onClick={startVoice}
                                                        disabled={report.finalized}
                                                    >
                                                        {listening
                                                            ? <MicOff size={16} />
                                                            : <Mic size={16} />
                                                        }

                                                        {listening
                                                            ? 'Stop listening'
                                                            : 'Dictate impression'
                                                        }
                                                    </button>
                                                </div>
                                            }
                                        </div>
                                    )
                                }

                                <div className="section-divider">
                                    <span>SUPPORTING IMAGES</span>
                                </div>

                                <div className="image-upload">
                                    <div>
                                        <div className="upload-icon">
                                            <FileImage size={20} />
                                        </div>

                                        <b>Attach endoscopy images</b>

                                        <p>
                                            Browse local files and add images to this report.
                                            JPG, PNG or WEBP.
                                        </p>
                                    </div>

                                    <button
                                        className="secondary-btn"
                                        onClick={() => fileRef.current?.click()}
                                        disabled={report.finalized}
                                    >
                                        <Upload size={15} />
                                        Browse files
                                    </button>

                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        hidden
                                        onChange={addImages}
                                    />
                                </div>

                                {(report.images || []).length > 0 &&
                                    <div className="image-grid">
                                        {report.images.map((im, i) =>
                                            <div
                                                className="image-thumb"
                                                key={`${im.name}-${i}`}
                                            >
                                                <img
                                                    src={im.data}
                                                    alt={`Endoscopy image ${i + 1}`}
                                                />

                                                <div className="image-actions">
                                                    <button
                                                        title="Move image earlier"
                                                        onClick={() => moveImage(i, -1)}
                                                        disabled={report.finalized || i === 0}
                                                    >
                                                        ↑
                                                    </button>

                                                    <button
                                                        title="Move image later"
                                                        onClick={() => moveImage(i, 1)}
                                                        disabled={
                                                            report.finalized ||
                                                            i === report.images.length - 1
                                                        }
                                                    >
                                                        ↓
                                                    </button>

                                                    <button
                                                        title="Remove image"
                                                        onClick={() =>
                                                            update(
                                                                'images',
                                                                report.images.filter(
                                                                    (_, n) => n !== i
                                                                )
                                                            )
                                                        }
                                                        disabled={report.finalized}
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                }

                                <div className="section-divider">
                                    <span>DOCTOR SIGN-OFF</span>
                                </div>

                                <label className="field-label">
                                    Doctor's name
                                </label>

                                <input
                                    className="text-field"
                                    value={report.doctorName || ''}
                                    onChange={e => update('doctorName', e.target.value)}
                                    placeholder="Enter doctor's name (leave blank for line)"
                                    disabled={report.finalized}
                                />

                                <div className="form-bottom">
                                    <span>
                                        {report.finalized
                                            ? 'Finalized report — editing locked'
                                            : report.status === 'marked_for_review'
                                                ? 'Marked for Review — reopen from dashboard to review and finalize'
                                                : 'Draft is saved automatically on this device'
                                        }
                                    </span>
                                </div>
                            </div>
                        </section>

                        <aside className="preview-column">
                            <div className="preview-head">
                                <div>
                                    <b>Report preview</b>
                                    <small>Print layout · A4</small>
                                </div>

                                <button
                                    className="icon-btn"
                                    onClick={print}
                                >
                                    <Printer size={16} />
                                </button>
                            </div>

                            <div className="paper" id="print-report">
                                <div className="hospital-head">
                                    <img
                                        className="hospital-logo"
                                        src={`${import.meta.env.BASE_URL}amrita-logo.png`}
                                        alt="Amrita Hospitals"
                                    />

                                    <div className="hospital-name">
                                        <h2>AMRITA INSTITUTE OF MEDICAL SCIENCES</h2>
                                        <p>Sector 88, Faridabad, Haryana – 121002</p>
                                        <h4>
                                            DEPARTMENT OF GASTROENTEROLOGY AND HEPATOLOGY
                                        </h4>
                                    </div>
                                </div>

                                <div className="red-rule"></div>

                                <div className="report-kind">
                                    E N D O S C O P Y
                                </div>

                                <div className="patient-meta">
                                    <div>
                                        <small>PATIENT NAME</small>
                                        <b>{active.patientName}</b>

                                        <small>MRD NO</small>
                                        <b>{active.patientId}</b>

                                        <small>DEPARTMENT</small>
                                        <b>
                                            {active.department || 'Gastroenterology and Hepatology'}
                                        </b>
                                    </div>

                                    <div>
                                        <small>AGE / GENDER</small>
                                        <b>
                                            {active.age || '—'} / {active.gender || '—'}
                                        </b>

                                        <small>REFERRED BY</small>
                                        <b>{active.orderedBy || '—'}</b>
                                    </div>

                                    <div>
                                        <small>DATE</small>
                                        <b>
                                            {new Date(active.orderDateTime)
                                                .toLocaleDateString('en-GB')}
                                        </b>

                                        <small>ORDER ID</small>
                                        <b>{active.orderId}</b>
                                    </div>
                                </div>

                                {report.images?.length > 0 &&
                                    <section className="paper-images-section">
                                        <h4 className="paper-subhead">
                                            ENDOSCOPY IMAGES
                                        </h4>

                                        <div className="paper-images">
                                            {report.images.slice(0, 6).map((im, i) =>
                                                <figure
                                                    className="paper-figure"
                                                    key={`${im.name}-${i}`}
                                                >
                                                    <img
                                                        src={im.data}
                                                        alt={`Endoscopy image ${i + 1}`}
                                                    />
                                                </figure>
                                            )}
                                        </div>
                                    </section>
                                }

                                <h3 className="paper-title">
                                    {normalizeProcedure(report.procedure).toUpperCase()}
                                </h3>

                                <div className="paper-content">
                                    <table className="paper-table">
                                        <thead>
                                            <tr>
                                                <th>PARAMETER</th>
                                                <th>FINDINGS / DETAILS</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            <tr>
                                                <td>Indication</td>
                                                <td>{report.indication || '—'}</td>
                                            </tr>

                                            {sections[normalizeProcedure(report.procedure)]
                                                .flatMap(s => s.fields)
                                                .filter(([label, key]) =>
                                                    report[key]?.trim()
                                                )
                                                .map(([label, key]) =>
                                                    <tr key={key}>
                                                        <td>{label}</td>
                                                        <td>{report[key]}</td>
                                                    </tr>
                                                )
                                            }
                                        </tbody>
                                    </table>
                                </div>

                                <div className="paper-signoff">
                                    <div>
                                        <small>DOCTOR'S NAME</small>
                                        <b>
                                            {report.doctorName?.trim() ||
                                                '_________________________'}
                                        </b>
                                    </div>

                                    <div>
                                        <small>SIGNATURE</small>
                                        <b>_________________________</b>
                                    </div>
                                </div>

                                <div className="paper-footer">
                                    <span>Amrita Institute of Medical Sciences</span>
                                    <span>Order: {active.orderId}</span>
                                </div>
                            </div>

                            <p className="preview-note">
                                Preview updates as the doctor enters report details.
                            </p>
                        </aside>
                    </div>
                </>
            }
        </main>
    </div>;
}
