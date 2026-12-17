import Foundation
import ImageIO
import UniformTypeIdentifiers

/// Turns a picked photo into the JPEG the API accepts: the long side at most 1280 px, under 1 MB.
enum PhotoPrep {
  static let maxSide = 1280
  static let maxBytes = 1_000_000

  /// Nil when the data is not an image or will not fit the size limit.
  /// The thumbnail applies the EXIF orientation, and the encoder writes the pixels alone,
  /// so the GPS position a camera stores never leaves the phone.
  static func jpeg(from data: Data) -> Data? {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: maxSide,
    ]
    guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
    for quality in [0.85, 0.7, 0.55, 0.4] {
      if let jpeg = encode(image, quality: quality), jpeg.count <= maxBytes { return jpeg }
    }
    return nil
  }

  private static func encode(_ image: CGImage, quality: Double) -> Data? {
    let output = NSMutableData()
    guard let destination = CGImageDestinationCreateWithData(output, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
    CGImageDestinationAddImage(destination, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
    guard CGImageDestinationFinalize(destination) else { return nil }
    return output as Data
  }
}
