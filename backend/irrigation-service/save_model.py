"""
Script to train and save the irrigation ML model
Run this after training your model in the Jupyter notebook
"""
import pandas as pd
import numpy as np
import pickle
import joblib
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import GaussianNB
from sklearn import metrics
import os
def train_and_save_model():
    """Train the irrigation model and save it for production use"""
    dataset = pd.read_csv('dataset/data.csv')
    print(f"Dataset loaded: {dataset.shape}")
    print(f"Columns: {list(dataset.columns)}")
    X = dataset.drop(['crop', 'pump'], axis=1)
    y = dataset['pump']
    print(f"Features: {list(X.columns)}")
    print(f"Feature shape: {X.shape}")
    print(f"Target shape: {y.shape}")
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=56
    )
    model = GaussianNB()
    model.fit(X_train, y_train)
    y_pred_train = model.predict(X_train)
    y_pred_test = model.predict(X_test)
    train_accuracy = metrics.accuracy_score(y_train, y_pred_train) * 100
    test_accuracy = metrics.accuracy_score(y_test, y_pred_test) * 100
    print(f"\nModel Performance:")
    print(f"Train Accuracy: {train_accuracy:.2f}%")
    print(f"Test Accuracy: {test_accuracy:.2f}%")
    os.makedirs('models', exist_ok=True)
    model_path_pkl = 'models/irrigation_model.pkl'
    model_path_joblib = 'models/irrigation_model.joblib'
    with open(model_path_pkl, 'wb') as f:
        pickle.dump(model, f)
    joblib.dump(model, model_path_joblib)
    feature_names = list(X.columns)
    with open('models/feature_names.pkl', 'wb') as f:
        pickle.dump(feature_names, f)
    metadata = {
        'model_type': 'GaussianNB',
        'features': feature_names,
        'train_accuracy': train_accuracy,
        'test_accuracy': test_accuracy,
        'dataset_size': len(dataset),
        'training_date': pd.Timestamp.now().isoformat()
    }
    with open('models/model_metadata.pkl', 'wb') as f:
        pickle.dump(metadata, f)
    print(f"\nModel saved successfully:")
    print(f"- Pickle format: {model_path_pkl}")
    print(f"- Joblib format: {model_path_joblib}")
    print(f"- Feature names: models/feature_names.pkl")
    print(f"- Metadata: models/model_metadata.pkl")
    print(f"\nTesting saved model...")
    loaded_model = joblib.load(model_path_joblib)
    sample_data = [[500, 20], [800, 25], [300, 30]]
    predictions = loaded_model.predict(sample_data)
    probabilities = loaded_model.predict_proba(sample_data)
    print(f"Sample predictions:")
    for i, (data, pred, prob) in enumerate(zip(sample_data, predictions, probabilities)):
        print(f"  Input: moisture={data[0]}, temp={data[1]}°C")
        print(f"  Prediction: {'Turn ON pump' if pred == 1 else 'Keep pump OFF'}")
        print(f"  Confidence: {prob[pred]*100:.1f}%")
        print()
    return model, metadata
if __name__ == "__main__":
    model, metadata = train_and_save_model()
    print("Model training and saving completed!")
