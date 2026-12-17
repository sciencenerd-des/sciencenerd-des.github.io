// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "nyc-taxi.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"month", type text}, {"borough", type text}, {"payment", type text}, {"pickup_hour", type text}, {"trips", type number}, {"miles", type number}, {"fares", type number}, {"tips", type number}}, "en-US")
in
    Typed
