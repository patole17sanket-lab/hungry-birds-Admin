import { useRouter } from 'next/router';
import { useEffect } from 'react';

const PrivateRoute = ({ children }) => {
  const router = useRouter();
  const token = localStorage.getItem('jwt_token'); // Or check for an HTTP-only cookie

  useEffect(() => {
    if (!token) {
      router.push('/login'); // Redirect to login page
    }
  }, [token, router]);

  // Only render children if the token is present
  if (!token) {
    return <p>Redirecting to login...</p>;
  }

  return <>{children}</>;
};

export default PrivateRoute;