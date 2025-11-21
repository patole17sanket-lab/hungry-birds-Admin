import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, onSnapshot, doc, updateDoc, query, orderBy, Timestamp } from 'firebase/firestore';
import { Archive, CheckCircle, Mail, RotateCcw, Send, User, MessageSquare, Clock, Users, Shield, Loader2, ArrowRight } from 'lucide-react';

// --- Global Variables (Provided by Canvas Environment) ---
// Note: These variables are expected to be defined in the execution environment.
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// Utility for exponential backoff (crucial for API stability)
const useExponentialBackoff = (operation, dependencies) => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const execute = useCallback(async (...args) => {
        setLoading(true);
        setError(null);
        let lastError = null;
        const maxRetries = 5;

        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const result = await operation(...args);
                setLoading(false);
                return result;
            } catch (err) {
                lastError = err;
                console.error(`Attempt ${attempt + 1} failed:`, err);
                if (attempt < maxRetries - 1) {
                    const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
            }
        }
        setLoading(false);
        setError(lastError.message || 'An unknown error occurred after multiple retries.');
        throw lastError;
    }, [...dependencies]);

    return { execute, loading, error };
};

// --- Contact Form Component ---
const ContactForm = ({ db, userId }) => {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [status, setStatus] = useState(''); // 'success', 'error'

    const addSubmission = useCallback(async () => {
        if (!name || !email || !message) {
            setStatus('Please fill out all fields.');
            return;
        }

        const submissionData = {
            name,
            email,
            message,
            status: 'new',
            createdAt: Timestamp.now(),
            userId: userId,
            appId: appId,
        };

        // Path for public submissions that all admins can view:
        const collectionPath = `artifacts/${appId}/public/data/contactSubmissions`;

        try {
            await addDoc(collection(db, collectionPath), submissionData);
            setStatus('success');
            setName('');
            setEmail('');
            setMessage('');
        } catch (error) {
            console.error("Error adding document: ", error);
            setStatus(`error: ${error.message}`);
        }
    }, [db, name, email, message, userId]);

    const { execute: handleSubmit, loading, error } = useExponentialBackoff(addSubmission, [addSubmission]);

    useEffect(() => {
        if (status === 'success') {
            const timer = setTimeout(() => setStatus(''), 5000);
            return () => clearTimeout(timer);
        }
    }, [status]);

    return (
        <div className="p-6 md:p-10 bg-white rounded-xl shadow-2xl w-full max-w-lg">
            <h2 className="text-3xl font-extrabold text-gray-900 mb-6 flex items-center">
                <Send className="w-6 h-6 mr-2 text-indigo-600" />
                Contact Us
            </h2>
            <p className="text-gray-500 mb-8">
                We're here to help! Please fill out the form below and we'll get back to you shortly.
            </p>

            <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }} className="space-y-6">
                <div>
                    <label htmlFor="name" className="block text-sm font-medium text-gray-700">Name</label>
                    <input
                        type="text"
                        id="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        className="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                    />
                </div>
                <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
                    <input
                        type="email"
                        id="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                    />
                </div>
                <div>
                    <label htmlFor="message" className="block text-sm font-medium text-gray-700">Message</label>
                    <textarea
                        id="message"
                        rows="4"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        required
                        className="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                    ></textarea>
                </div>

                {status === 'success' && (
                    <div className="p-3 bg-green-100 text-green-700 rounded-lg flex items-center">
                        <CheckCircle className="w-5 h-5 mr-2" />
                        Submission successful!
                    </div>
                )}
                {status.startsWith('error') && (
                    <div className="p-3 bg-red-100 text-red-700 rounded-lg flex items-center">
                        <div className="font-bold">Error:</div> {status.substring(6)}
                    </div>
                )}
                {error && (
                    <div className="p-3 bg-red-100 text-red-700 rounded-lg flex items-center">
                        <div className="font-bold">Network Error:</div> {error}
                    </div>
                )}

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-lg shadow-lg text-lg font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition duration-300 disabled:opacity-50"
                >
                    {loading ? (
                        <>
                            <Loader2 className="animate-spin w-5 h-5 mr-2" /> Submitting...
                        </>
                    ) : (
                        <>
                            <Send className="w-5 h-5 mr-2" /> Send Message
                        </>
                    )}
                </button>
            </form>
        </div>
    );
};

// --- Submission Item Component for Admin Panel ---
const StatusIndicator = ({ status }) => {
    let style = { text: status, color: 'text-gray-600', bg: 'bg-gray-100' };
    let Icon = Clock;

    switch (status) {
        case 'new':
            style = { text: 'New', color: 'text-red-600', bg: 'bg-red-100' };
            Icon = RotateCcw;
            break;
        case 'responded':
            style = { text: 'Responded', color: 'text-blue-600', bg: 'bg-blue-100' };
            Icon = Mail;
            break;
        case 'resolved':
            style = { text: 'Resolved', color: 'text-green-600', bg: 'bg-green-100' };
            Icon = CheckCircle;
            break;
        case 'archived':
            style = { text: 'Archived', color: 'text-yellow-600', bg: 'bg-yellow-100' };
            Icon = Archive;
            break;
        default:
            break;
    }

    return (
        <span className={`inline-flex items-center px-3 py-1 text-xs font-semibold rounded-full ${style.color} ${style.bg} whitespace-nowrap`}>
            <Icon className="w-3 h-3 mr-1" />
            {style.text}
        </span>
    );
};

const SubmissionItem = ({ submission, db }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const { id, name, email, message, status, createdAt } = submission;

    const formattedDate = useMemo(() => {
        if (createdAt && createdAt.toDate) {
            return createdAt.toDate().toLocaleString();
        }
        return 'N/A';
    }, [createdAt]);

    const updateSubmission = useCallback(async (newStatus) => {
        if (!db) return;
        const docRef = doc(db, `artifacts/${appId}/public/data/contactSubmissions`, id);

        try {
            await updateDoc(docRef, { status: newStatus });
        } catch (error) {
            console.error(`Error updating status to ${newStatus}:`, error);
        }
    }, [db, id]);

    const { execute: handleUpdateStatus, loading: isUpdating } = useExponentialBackoff(updateSubmission, [updateSubmission]);

    const ActionButton = ({ icon: Icon, text, onClick, currentStatus, newStatus, colorClass, hoverClass }) => (
        <button
            onClick={() => onClick(newStatus)}
            disabled={isUpdating || currentStatus === newStatus}
            className={`flex items-center text-sm px-3 py-1.5 rounded-lg transition duration-150 ${colorClass} ${currentStatus === newStatus ? 'opacity-50 cursor-not-allowed' : hoverClass}`}
        >
            <Icon className="w-4 h-4 mr-1" />
            {text}
        </button>
    );

    return (
        <div className="bg-white p-4 rounded-xl shadow-md transition duration-300 hover:shadow-lg border border-gray-200">
            <div className="flex justify-between items-start cursor-pointer" onClick={() => setIsExpanded(!isExpanded)}>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-3 mb-1">
                        <StatusIndicator status={status} />
                        <p className="text-lg font-semibold truncate text-gray-800">{name}</p>
                    </div>
                    <p className="text-sm text-gray-500 truncate">{email}</p>
                </div>
                <div className="text-right ml-4">
                    <p className="text-xs text-gray-400 mb-1">{formattedDate}</p>
                    <ArrowRight className={`w-5 h-5 text-gray-400 transform transition-transform ${isExpanded ? 'rotate-90' : 'rotate-0'}`} />
                </div>
            </div>

            {isExpanded && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                    <h4 className="font-medium text-gray-700 mb-2 flex items-center"><MessageSquare className="w-4 h-4 mr-2" /> Message:</h4>
                    <p className="text-gray-600 bg-gray-50 p-3 rounded-lg whitespace-pre-wrap">{message}</p>

                    <div className="mt-4 flex flex-wrap gap-2">
                        <ActionButton
                            icon={Mail}
                            text="Mark Responded"
                            onClick={handleUpdateStatus}
                            currentStatus={status}
                            newStatus="responded"
                            colorClass="text-blue-600 bg-blue-50"
                            hoverClass="hover:bg-blue-100"
                        />
                        <ActionButton
                            icon={CheckCircle}
                            text="Mark Resolved"
                            onClick={handleUpdateStatus}
                            currentStatus={status}
                            newStatus="resolved"
                            colorClass="text-green-600 bg-green-50"
                            hoverClass="hover:bg-green-100"
                        />
                        <ActionButton
                            icon={Archive}
                            text="Archive"
                            onClick={handleUpdateStatus}
                            currentStatus={status}
                            newStatus="archived"
                            colorClass="text-yellow-600 bg-yellow-50"
                            hoverClass="hover:bg-yellow-100"
                        />
                        <ActionButton
                            icon={RotateCcw}
                            text="Reset to New"
                            onClick={handleUpdateStatus}
                            currentStatus={status}
                            newStatus="new"
                            colorClass="text-red-600 bg-red-50"
                            hoverClass="hover:bg-red-100"
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

// --- Admin Panel Component ---
const AdminPanel = ({ db }) => {
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filter, setFilter] = useState('new'); // 'new', 'responded', 'resolved', 'archived', 'all'

    useEffect(() => {
        if (!db) return;

        // Path to the public submissions collection
        const collectionPath = `artifacts/${appId}/public/data/contactSubmissions`;
        const submissionsRef = collection(db, collectionPath);
        
        // Create a query to order by creation date (newest first)
        const q = query(submissionsRef, orderBy("createdAt", "desc"));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const submissionsList = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setSubmissions(submissionsList);
            setLoading(false);
        }, (err) => {
            console.error("Firestore error:", err);
            setError(err.message);
            setLoading(false);
        });

        // Cleanup the listener on component unmount
        return () => unsubscribe();
    }, [db]);

    const filteredSubmissions = useMemo(() => {
        if (filter === 'all') {
            return submissions;
        }
        return submissions.filter(s => s.status === filter);
    }, [submissions, filter]);

    const filters = [
        { label: 'New', value: 'new', count: submissions.filter(s => s.status === 'new').length, color: 'bg-red-500' },
        { label: 'Responded', value: 'responded', count: submissions.filter(s => s.status === 'responded').length, color: 'bg-blue-500' },
        { label: 'Resolved', value: 'resolved', count: submissions.filter(s => s.status === 'resolved').length, color: 'bg-green-500' },
        { label: 'Archived', value: 'archived', count: submissions.filter(s => s.status === 'archived').length, color: 'bg-yellow-500' },
        { label: 'All', value: 'all', count: submissions.length, color: 'bg-gray-500' },
    ];

    return (
        <div className="w-full">
            <h2 className="text-3xl font-extrabold text-gray-900 mb-2 flex items-center">
                <Shield className="w-6 h-6 mr-2 text-indigo-600" />
                Admin Panel
            </h2>
            <p className="text-gray-500 mb-6">Manage all incoming contact form submissions in real-time.</p>

            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2 mb-8 p-3 bg-white rounded-xl shadow-inner">
                {filters.map(f => (
                    <button
                        key={f.value}
                        onClick={() => setFilter(f.value)}
                        className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition duration-150 ${filter === f.value
                            ? `${f.color} text-white shadow-md`
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}>
                        {f.label}
                        <span className="ml-2 bg-white text-gray-900 rounded-full px-2 py-0.5 text-xs font-bold">
                            {f.count}
                        </span>
                    </button>
                ))}
            </div>

            {loading && (
                <div className="flex justify-center items-center h-48 bg-white rounded-xl shadow-md">
                    <Loader2 className="animate-spin w-8 h-8 text-indigo-500 mr-3" />
                    <p className="text-xl text-gray-600">Loading Submissions...</p>
                </div>
            )}

            {error && (
                <div className="p-6 bg-red-100 text-red-700 rounded-xl shadow-md">
                    <div className="font-bold">Error connecting to database:</div> {error}
                </div>
            )}

            {!loading && !error && filteredSubmissions.length === 0 && (
                <div className="p-10 text-center bg-white rounded-xl shadow-md">
                    <Archive className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <p className="text-xl font-medium text-gray-600">No submissions found with status: "{filter}".</p>
                </div>
            )}

            <div className="space-y-4">
                {filteredSubmissions.map(submission => (
                    <SubmissionItem key={submission.id} submission={submission} db={db} />
                ))}
            </div>
        </div>
    );
};

// --- Main Application Component ---
const App = () => {
    // 1. Firebase State
    const [db, setDb] = useState(null);
    const [auth, setAuth] = useState(null);
    const [userId, setUserId] = useState(null);
    const [isAuthReady, setIsAuthReady] = useState(false);
    const [authError, setAuthError] = useState(null);

    // 2. UI State
    const [isAdminView, setIsAdminView] = useState(false);

    // --- Firebase Initialization and Authentication ---
    useEffect(() => {
        try {
            // Initialize Firebase App
            const app = initializeApp(firebaseConfig);
            const firestore = getFirestore(app);
            const firebaseAuth = getAuth(app);
            setDb(firestore);
            setAuth(firebaseAuth);

            // Log level for debugging
            // import { setLogLevel } from 'firebase/firestore'; setLogLevel('debug');

            // Sign-in logic
            const signIn = async (auth) => {
                if (initialAuthToken) {
                    await signInWithCustomToken(auth, initialAuthToken);
                } else {
                    await signInAnonymously(auth);
                }
            };

            // Authentication state listener
            const unsubscribe = onAuthStateChanged(firebaseAuth, async (user) => {
                if (!user) {
                    // User is signed out or initial sign-in has not happened. Force sign-in.
                    try {
                        await signIn(firebaseAuth);
                    } catch (err) {
                        console.error("Authentication error on sign-in:", err);
                        setAuthError("Failed to authenticate. Check console for details.");
                    }
                } else {
                    // User is signed in.
                    setUserId(user.uid);
                    setIsAuthReady(true);
                }
            });

            // Clean up the listener
            return () => unsubscribe();
        } catch (error) {
            console.error("Firebase initialization failed:", error);
            setAuthError(`Firebase Init Error: ${error.message}`);
        }
    }, []); // Run only once on mount

    // Loading State
    if (!isAuthReady || !db) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="flex flex-col items-center p-6 bg-white rounded-xl shadow-xl">
                    <Loader2 className="animate-spin w-10 h-10 text-indigo-500 mb-4" />
                    <p className="text-xl font-medium text-gray-700">Connecting to services...</p>
                    {authError && <p className="mt-4 text-red-500 text-sm">{authError}</p>}
                </div>
            </div>
        );
    }

    // Main App Render
    return (
        <div className="min-h-screen bg-gray-50 font-sans">
            <header className="bg-white shadow-sm sticky top-0 z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                    <h1 className="text-2xl font-bold text-indigo-600 flex items-center">
                        <Users className="w-6 h-6 mr-2" /> Contact Flow
                    </h1>
                    <div className="flex items-center space-x-4">
                        <button
                            onClick={() => setIsAdminView(prev => !prev)}
                            className="flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg text-white bg-gray-700 hover:bg-gray-800 transition duration-150 shadow-md"
                        >
                            {isAdminView ? (
                                <>
                                    <Send className="w-4 h-4 mr-2" /> Switch to Contact Form
                                </>
                            ) : (
                                <>
                                    <Shield className="w-4 h-4 mr-2" /> Switch to Admin Panel
                                </>
                            )}
                        </button>
                        <span className="text-xs text-gray-500 hidden md:block" title="Current User ID (for multi-user testing)">
                            UID: <span className="font-mono text-gray-700">{userId}</span>
                        </span>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {isAdminView ? (
                    <AdminPanel db={db} />
                ) : (
                    <div className="flex justify-center">
                        <ContactForm db={db} userId={userId} />
                    </div>
                )}
            </main>
        </div>
    );
};

export default App;
