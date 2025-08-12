import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';

const Home = () => {
  const { isAuthenticated, user, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading) {
      if (isAuthenticated) {
        // User is logged in
        if (user?.favorite_city_id) {
          // User has favorite city, go to dashboard
          navigate('/dashboard', { replace: true });
        } else {
          // User needs to set up location
          navigate('/setup-location', { replace: true });
        }
      } else {
        // User is not logged in, go to login page
        navigate('/login', { replace: true });
      }
    }
  }, [isAuthenticated, user?.favorite_city_id, isLoading, navigate]);

  // Show loading while determining where to redirect
  return (
    <div className="min-h-screen bg-gradient-sky flex items-center justify-center">
      <div className="text-center text-white">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
        <p>Loading...</p>
      </div>
    </div>
  );
};

export default Home;
