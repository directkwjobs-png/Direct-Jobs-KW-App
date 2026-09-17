import os
from pygments import highlight
from pygments.lexers import get_lexer_by_name, guess_lexer_for_filename
from pygments.formatters import ImageFormatter
from PIL import Image, ImageDraw, ImageFont

code = """import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function App() {
  // Test comment for direct jobs kw
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Direct Jobs Kuwait</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    color: '#ffffff',
    fontWeight: 'bold',
  },
});
"""

formatter = ImageFormatter(
    style='monokai',
    line_numbers=True,
    font_name='Consolas',
    font_size=16,
    line_number_bg='#1e1e2e',
    line_number_fg='#6c7086',
    background_color='#181825',
    line_number_chars=3
)

lexer = get_lexer_by_name('tsx')
img_data = highlight(code, lexer, formatter)

os.makedirs('scratch', exist_ok=True)
with open('scratch/test.png', 'wb') as f:
    f.write(img_data)

img = Image.open('scratch/test.png')
# Convert to RGB and save as JPG
rgb_img = img.convert('RGB')
rgb_img.save('scratch/test.jpg', 'JPEG', quality=95)
print(f"Successfully generated image size: {img.size}")
