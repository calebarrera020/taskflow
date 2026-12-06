# Capacitor
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep class * extends com.getcapacitor.Plugin { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public *;
}

# Puentes JavaScript de Android
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Cordova
-keep class org.apache.cordova.** { *; }
