// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "himalaya.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"peak", type text}, {"season", type text}, {"decade", type text}, {"year", type text}, {"expeditions", type number}, {"climbers", type number}, {"fatalities", type number}, {"summits", type number}, {"altitude", type number}, {"avalanche", type number}, {"crevasse", type number}, {"disappearance", type number}, {"exhaustion", type number}, {"exposure", type number}, {"fall", type number}, {"rock_ice", type number}, {"icefall", type number}, {"illness", type number}, {"other", type number}, {"unknown", type number}}, "en-US")
in
    Typed
