/**
 * SANE Scanner Wrapper Header
 *
 * Native Node.js addon for SANE scanner access on Linux.
 * Placeholder implementation - actual SANE library integration required.
 */

#ifndef SANE_WRAPPER_H
#define SANE_WRAPPER_H

#include <napi.h>
#include <string>

/** Native scanner bindings for SANE on Linux. */
namespace SaneWrapper {

/** Expose the placeholder scanner through the Node.js addon interface. */
class SaneScanner : public Napi::ObjectWrap<SaneScanner> {
public:
    /** Register the scanner constructor and its methods on the module exports. */
    static Napi::Object Init(Napi::Env env, Napi::Object exports);
    /** Create a scanner instance in the uninitialized state. */
    SaneScanner(const Napi::CallbackInfo& info);

private:
    Napi::Value Initialize(const Napi::CallbackInfo& info);
    Napi::Value EnumerateDevices(const Napi::CallbackInfo& info);
    Napi::Value SelectDevice(const Napi::CallbackInfo& info);
    Napi::Value GetCapabilities(const Napi::CallbackInfo& info);
    Napi::Value Scan(const Napi::CallbackInfo& info);
    Napi::Value CancelScan(const Napi::CallbackInfo& info);
    Napi::Value Close(const Napi::CallbackInfo& info);

    bool isInitialized_;
    std::string selectedDeviceId_;
};

} // namespace SaneWrapper

#endif // SANE_WRAPPER_H
