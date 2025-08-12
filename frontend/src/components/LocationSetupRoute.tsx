import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import LocationSetup from './LocationSetup';
import { City } from '@/lib/api';

const LocationSetupRoute = () => {
  const { needsLocationSetup } = useAuth();
  const navigate = useNavigate();

  const handleLocationSetupComplete = (city: City) => {
    // Redirect to dashboard with the selected city
    navigate(`/dashboard?cityId=${city.id}&city=${encodeURIComponent(city.name)}`, { replace: true });
  };

  if (!needsLocationSetup) {
    // If user doesn't need location setup, redirect to dashboard
    navigate('/dashboard', { replace: true });
    return null;
  }

  return <LocationSetup onComplete={handleLocationSetupComplete} />;
};

export default LocationSetupRoute;
