package marra

class EngineError(val stage: String, val validationCheck: String = stage) : IllegalArgumentException(stage)

fun reject(stage: String, validationCheck: String = stage): Nothing = throw EngineError(stage, validationCheck)
