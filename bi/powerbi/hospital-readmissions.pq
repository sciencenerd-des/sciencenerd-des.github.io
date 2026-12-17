// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "hospital-readmissions.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"age", type text}, {"admission", type text}, {"specialty", type text}, {"source", type text}, {"prior", type text}, {"stay", type text}, {"encounters", type number}, {"returns", type number}, {"days", type number}}, "en-US")
in
    Typed
