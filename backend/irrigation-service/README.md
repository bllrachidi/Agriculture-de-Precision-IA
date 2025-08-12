# 🌱 Irrigation ML Model - Usage Guide

This directory contains the complete irrigation machine learning system that predicts when to turn on/off irrigation pumps based on soil moisture and temperature data.

## 📁 Files Overview

- `intelligent-modern-irrigation-ml-model.ipynb` - Original Jupyter notebook with model development
- `save_model.py` - Script to train and save the model for production
- `irrigation_predictor.py` - Python class for making predictions
- `irrigation_api.py` - Flask API service for the model
- `dataset/data.csv` - Training data (moisture, temperature, pump decisions)
- `models/` - Directory containing saved models and metadata

## 🚀 Quick Start

### 1. Train and Save the Model

First, run the training script to create the production model:

```bash
cd irrigation_model
python save_model.py
```

This will:
- Load the training data from `dataset/data.csv`
- Train a Gaussian Naive Bayes model
- Save the model in `models/` directory
- Display accuracy metrics (should be ~98%)

### 2. Test the Predictor

Test the model with sample data:

```bash
python irrigation_predictor.py
```

This will run test cases and show predictions like:
```
Test 1:
  Input: Moisture=300, Temperature=25°C
  Recommendation: Turn ON irrigation pump
  Confidence: 95.2%
  Risk Level: LOW_RISK
```

### 3. Start the API Service

Launch the Flask API for integration:

```bash
python irrigation_api.py
```

The API will be available at `http://localhost:5003`

## 🔌 API Endpoints

### Health Check
```bash
GET http://localhost:5003/health
```

### Model Information
```bash
GET http://localhost:5003/model/info
```

### Single Prediction
```bash
POST http://localhost:5003/predict
Content-Type: application/json

{
  "moisture": 500,
  "temperature": 25
}
```

Response:
```json
{
  "success": true,
  "prediction": {
    "prediction": 1,
    "recommendation": "Turn ON irrigation pump",
    "confidence": 95.2,
    "risk_level": "LOW_RISK",
    "probabilities": {
      "pump_off": 4.8,
      "pump_on": 95.2
    }
  }
}
```

### Weather Integration
```bash
POST http://localhost:5003/predict/weather
Content-Type: application/json

{
  "moisture": 500,
  "temperature": 25,
  "humidity": 65,
  "city": "Casablanca"
}
```

## 🌐 Integration with Weather App

The irrigation model is automatically integrated with your weather service. When you call:

```bash
GET http://localhost:5001/weather/city/2542051
```

The response now includes irrigation recommendations:

```json
{
  "data": {
    "temperature": 28.11,
    "moisture": 78,
    "irrigation": {
      "prediction": 0,
      "recommendation": "Keep irrigation pump OFF",
      "confidence": 87.3,
      "risk_level": "LOW_RISK"
    }
  }
}
```

## 📊 Model Details

- **Algorithm**: Gaussian Naive Bayes
- **Features**: Soil moisture (0-1000), Temperature (°C)
- **Output**: Binary classification (0=OFF, 1=ON)
- **Accuracy**: ~98% on test data
- **Training Data**: 200 samples with cotton crop data

### Input Ranges
- **Moisture**: 0-1000 (soil moisture sensor readings)
- **Temperature**: -10°C to 50°C (air temperature)

### Risk Assessment
- **LOW_RISK**: High confidence (>70%), normal conditions
- **MEDIUM_RISK**: Extreme temperature/moisture values
- **HIGH_RISK**: Low confidence (<70%)

## 🛠️ Customization

### Adding New Features
To add more input features (humidity, pH, etc.):

1. Update the training dataset in `dataset/data.csv`
2. Modify the feature extraction in `save_model.py`
3. Update the prediction functions in `irrigation_predictor.py`
4. Retrain the model

### Changing the Algorithm
To use a different ML algorithm:

1. Import the new algorithm in `save_model.py`
2. Replace `GaussianNB()` with your chosen algorithm
3. Retrain and save the model

## 🧪 Testing

### Manual Testing
```bash
# Test with different scenarios
python -c "
from irrigation_predictor import IrrigationPredictor
predictor = IrrigationPredictor()

# Dry soil, hot weather
result = predictor.predict_irrigation(200, 35)
print(f'Dry & Hot: {result[\"recommendation\"]}')

# Wet soil, cool weather  
result = predictor.predict_irrigation(800, 15)
print(f'Wet & Cool: {result[\"recommendation\"]}')
"
```

### API Testing
```bash
# Test API endpoint
curl -X POST http://localhost:5003/predict \
  -H "Content-Type: application/json" \
  -d '{"moisture": 300, "temperature": 30}'
```

## 📈 Performance Monitoring

The model includes confidence scoring and risk assessment to help monitor prediction quality:

- **High Confidence (>90%)**: Very reliable predictions
- **Medium Confidence (70-90%)**: Generally reliable
- **Low Confidence (<70%)**: Review conditions, may need human oversight

## 🔧 Troubleshooting

### Model Not Loading
- Ensure `models/irrigation_model.joblib` exists
- Run `python save_model.py` to create the model
- Check file permissions

### API Connection Issues
- Verify the API is running on port 5003
- Check firewall settings
- Ensure Flask dependencies are installed

### Poor Predictions
- Check input data ranges (moisture 0-1000, temp -10 to 50°C)
- Verify training data quality
- Consider retraining with more diverse data

## 📝 Next Steps

1. **Collect Real Data**: Replace sample data with actual sensor readings
2. **Expand Features**: Add humidity, soil pH, weather forecasts
3. **Improve Model**: Try ensemble methods or deep learning
4. **Add Scheduling**: Implement time-based irrigation scheduling
5. **Mobile Integration**: Create mobile app for farmers

## 🤝 Contributing

To improve the model:
1. Add more training data to `dataset/data.csv`
2. Experiment with new features
3. Test different algorithms
4. Validate with real-world irrigation systems
