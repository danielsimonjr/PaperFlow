/**
 * TWAIN Scanner Wrapper Header
 *
 * Native Node.js addon for TWAIN scanner access on Windows.
 * This is a placeholder implementation - actual TWAIN SDK integration required.
 */

#ifndef TWAIN_WRAPPER_H
#define TWAIN_WRAPPER_H

#include <napi.h>
#include <string>
#include <vector>

/** Native scanner bindings for TWAIN on Windows. */
namespace TwainWrapper {

/**
 * Scanner device information
 */
struct ScannerDevice {
    /** Identifier used to select the device. */
    std::string id;
    /** Display name for the device list. */
    std::string name;
    /** Name of the device vendor. */
    std::string manufacturer;
    /** Scanner model reported by the device. */
    std::string model;
    /** Whether the device can accept a request. */
    bool available;
};

/**
 * Scanner capabilities
 */
struct ScannerCapabilities {
    /** Whether the scanner has a flatbed. */
    bool hasFlatbed;
    /** Whether the scanner has an automatic document feeder. */
    bool hasADF;
    /** Whether the device supports two-sided scans. */
    bool duplex;
    /** Supported scan resolutions in dots per inch. */
    std::vector<int> resolutions;
    /** Color modes that the device advertises. */
    std::vector<std::string> colorModes;
    /** Page sizes that the device advertises. */
    std::vector<std::string> paperSizes;
    /** Maximum width of the scan area. */
    double maxWidth;
    /** Maximum height of the scan area. */
    double maxHeight;
};

/**
 * Scan settings
 */
struct ScanSettings {
    /** Scan resolution in dots per inch. */
    int resolution;
    /** Color mode for the scan. */
    std::string colorMode;
    /** Page size requested for the scan. */
    std::string paperSize;
    /** Whether to feed pages through the automatic document feeder. */
    bool useADF;
    /** Whether to scan both sides of the page. */
    bool duplex;
    /** Requested brightness adjustment. */
    int brightness;
    /** Requested contrast adjustment. */
    int contrast;
};

/**
 * Scan result
 */
struct ScanResult {
    /** Whether the scan produced an image. */
    bool success;
    /** Reason for a failed scan. */
    std::string errorMessage;
    /** Image bytes encoded as Base64. */
    std::string imageData;
    /** Width of the resulting image in pixels. */
    int width;
    /** Height of the resulting image in pixels. */
    int height;
    /** Scan resolution in dots per inch. */
    int resolution;
    /** Color mode for the scan. */
    std::string colorMode;
};

/**
 * Expose the mock TWAIN scanner through the Node.js addon interface.
 */
class TwainScanner : public Napi::ObjectWrap<TwainScanner> {
public:
    /** Register the scanner constructor and its methods on the module exports. */
    static Napi::Object Init(Napi::Env env, Napi::Object exports);
    /** Create a scanner instance in the uninitialized state. */
    TwainScanner(const Napi::CallbackInfo& info);

private:
    // Core methods
    Napi::Value Initialize(const Napi::CallbackInfo& info);
    Napi::Value EnumerateDevices(const Napi::CallbackInfo& info);
    Napi::Value SelectDevice(const Napi::CallbackInfo& info);
    Napi::Value GetCapabilities(const Napi::CallbackInfo& info);
    Napi::Value Scan(const Napi::CallbackInfo& info);
    Napi::Value CancelScan(const Napi::CallbackInfo& info);
    Napi::Value Close(const Napi::CallbackInfo& info);

    // State
    bool isInitialized_;
    std::string selectedDeviceId_;
};

} // namespace TwainWrapper

#endif // TWAIN_WRAPPER_H
