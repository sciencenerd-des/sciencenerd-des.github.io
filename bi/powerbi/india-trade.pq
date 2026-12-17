// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "india-trade.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"year", type text}, {"flow", type text}, {"partner", type text}, {"chapter", type text}, {"value", type number}, {"exports", type number}, {"imports", type number}, {"balance", type number}}, "en-US")
in
    Typed
