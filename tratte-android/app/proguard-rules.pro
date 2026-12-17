# kotlinx.serialization: keep generated serializers of the DTOs
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.**
-keepclassmembers @kotlinx.serialization.Serializable class it.tratte.** {
    *** Companion;
    *** INSTANCE;
    kotlinx.serialization.KSerializer serializer(...);
}
-keepclasseswithmembers class it.tratte.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# Retrofit interfaces are used through reflection
-keep,allowobfuscation,allowshrinking interface it.tratte.data.remote.TreniApi
-keep,allowobfuscation,allowshrinking class kotlin.coroutines.Continuation
-keep,allowobfuscation,allowshrinking class retrofit2.Response
