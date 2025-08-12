import os
import numpy as np
import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Conv2D, MaxPooling2D, Flatten, Dense, Dropout, BatchNormalization
from tensorflow.keras.preprocessing.image import ImageDataGenerator
from tensorflow.keras.optimizers import Adam
from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau, ModelCheckpoint
import matplotlib.pyplot as plt
from sklearn.metrics import classification_report, confusion_matrix
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

np.random.seed(42)
tf.random.set_seed(42)

class PlantDiseaseTrainer:
    def __init__(self, dataset_path='dataset/PlantVillage', model_path='model/plant_disease_model.h5'):
        self.dataset_path = dataset_path
        self.model_path = model_path
        self.img_size = (128, 128)
        self.batch_size = 32
        self.epochs = 50
        self.model = None
        self.history = None
        self.class_names = []
        
    def prepare_data(self):
        """Prepare training and validation data with augmentation"""
        logger.info("🔄 Preparing dataset...")
        
        train_datagen = ImageDataGenerator(
            rescale=1./255,
            rotation_range=20,
            width_shift_range=0.2,
            height_shift_range=0.2,
            shear_range=0.2,
            zoom_range=0.2,
            horizontal_flip=True,
            fill_mode='nearest',
            validation_split=0.2 
        )
        
        val_datagen = ImageDataGenerator(
            rescale=1./255,
            validation_split=0.2
        )
        
        self.train_generator = train_datagen.flow_from_directory(
            self.dataset_path,
            target_size=self.img_size,
            batch_size=self.batch_size,
            class_mode='categorical',
            subset='training',
            shuffle=True
        )
        
        self.val_generator = val_datagen.flow_from_directory(
            self.dataset_path,
            target_size=self.img_size,
            batch_size=self.batch_size,
            class_mode='categorical',
            subset='validation',
            shuffle=False
        )
        
        self.class_names = list(self.train_generator.class_indices.keys())
        self.num_classes = len(self.class_names)
        
        logger.info(f"📊 Dataset prepared:")
        logger.info(f"   - Classes: {self.num_classes}")
        logger.info(f"   - Training samples: {self.train_generator.samples}")
        logger.info(f"   - Validation samples: {self.val_generator.samples}")
        logger.info(f"   - Class names: {self.class_names}")
        
    def build_model(self):
        """Build an improved CNN model"""
        logger.info("🏗️ Building improved CNN model...")
        
        self.model = Sequential([
            Conv2D(32, (3, 3), activation='relu', input_shape=(*self.img_size, 3)),
            BatchNormalization(),
            Conv2D(32, (3, 3), activation='relu'),
            MaxPooling2D(2, 2),
            Dropout(0.25),
            
            Conv2D(64, (3, 3), activation='relu'),
            BatchNormalization(),
            Conv2D(64, (3, 3), activation='relu'),
            MaxPooling2D(2, 2),
            Dropout(0.25),
            
            Conv2D(128, (3, 3), activation='relu'),
            BatchNormalization(),
            Conv2D(128, (3, 3), activation='relu'),
            MaxPooling2D(2, 2),
            Dropout(0.25),
            
            Conv2D(256, (3, 3), activation='relu'),
            BatchNormalization(),
            Conv2D(256, (3, 3), activation='relu'),
            MaxPooling2D(2, 2),
            Dropout(0.25),
            
            Flatten(),
            Dense(512, activation='relu'),
            BatchNormalization(),
            Dropout(0.5),
            Dense(256, activation='relu'),
            BatchNormalization(),
            Dropout(0.5),
            Dense(self.num_classes, activation='softmax')
        ])
        
        self.model.compile(
            optimizer=Adam(learning_rate=0.001),
            loss='categorical_crossentropy',
            metrics=['accuracy']
        )
        
        logger.info("✅ Model built successfully!")
        self.model.summary()
        
    def train_model(self):
        """Train the model with callbacks"""
        logger.info("🚀 Starting model training...")
        
        os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
        
        callbacks = [
            EarlyStopping(
                monitor='val_accuracy',
                patience=10,
                restore_best_weights=True,
                verbose=1
            ),
            ReduceLROnPlateau(
                monitor='val_loss',
                factor=0.2,
                patience=5,
                min_lr=0.0001,
                verbose=1
            ),
            ModelCheckpoint(
                self.model_path,
                monitor='val_accuracy',
                save_best_only=True,
                verbose=1
            )
        ]
        
        steps_per_epoch = self.train_generator.samples // self.batch_size
        validation_steps = self.val_generator.samples // self.batch_size
        
        self.history = self.model.fit(
            self.train_generator,
            steps_per_epoch=steps_per_epoch,
            epochs=self.epochs,
            validation_data=self.val_generator,
            validation_steps=validation_steps,
            callbacks=callbacks,
            verbose=1
        )
        
        logger.info("✅ Training completed!")
        
    def evaluate_model(self):
        """Evaluate the trained model"""
        logger.info("📊 Evaluating model...")
        
        self.model = tf.keras.models.load_model(self.model_path)
        
        val_loss, val_accuracy = self.model.evaluate(self.val_generator, verbose=0)
        
        logger.info(f"📈 Final Results:")
        logger.info(f"   - Validation Loss: {val_loss:.4f}")
        logger.info(f"   - Validation Accuracy: {val_accuracy:.4f} ({val_accuracy*100:.2f}%)")
        
        self.val_generator.reset()
        predictions = self.model.predict(self.val_generator, verbose=1)
        predicted_classes = np.argmax(predictions, axis=1)
        true_classes = self.val_generator.classes
        
        logger.info("\n📋 Classification Report:")
        print(classification_report(true_classes, predicted_classes, target_names=self.class_names))
        
        return val_accuracy

def main():
    """Main training function"""
    logger.info("🌱 Starting Plant Disease Model Training...")
    
    trainer = PlantDiseaseTrainer()
    
    try:
        trainer.prepare_data()
        
        trainer.build_model()
        
        trainer.train_model()
        
        accuracy = trainer.evaluate_model()
        
        logger.info(f"🎉 Training completed successfully!")
        logger.info(f"📈 Final accuracy: {accuracy*100:.2f}%")
        logger.info(f"💾 Model saved to: {trainer.model_path}")
        
    except Exception as e:
        logger.error(f"❌ Training failed: {e}")
        raise

if __name__ == "__main__":
    main()
